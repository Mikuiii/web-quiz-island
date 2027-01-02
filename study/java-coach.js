(() => {
  'use strict';
  const cm=window.JavaCM;
  const toggle=cm.StateEffect.define();
  const key=text=>text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\s+/g,part=>part.trim()?part:'');
  const code=text=>text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*/g,s=>s.startsWith('//')?'':s).trimEnd();

  class Ghost extends cm.WidgetType {
    constructor(text, next, error) {
      super();
      this.text=text;
      this.next=next;
      this.error=error;
    }
    eq(other){return this.text===other.text&&this.next===other.next&&this.error===other.error}
    toDOM(){
      const element=document.createElement(this.next?'div':'span');
      element.className=this.error?'coachCorrection':this.next?'coachNextLine':'coachGhost';
      element.setAttribute('aria-hidden','true');
      element.dataset.preview=this.text;
      return element;
    }
  }

  // Pair positions in the example distinguish the outer ')' in print(f(x))
  // from the one belonging to f. A negative start means a previous line.
  function example(text,index,blocks){
    const body=text.trimStart(),stack=[],pairs=[];
    for(const token of body.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[()[\]{}]/g)){
      const at=token.index;
      if(token[0].length>1)pairs.push({start:at,end:at+token[0].length-1,quoted:true});
      else if('([{'.includes(token[0]))stack.push(at);
      else pairs.push({start:stack.pop()??-1,end:at});
    }
    const indent=text.slice(0,text.length-body.length);
    const row={text,index,body,indent,match:key(text),pairs,open:stack};
    // Multi-line declarations can put the opening brace on a continuation line.
    if(body.startsWith('}')&&blocks.length)blocks.pop().closing=indent+'}';
    if(body.endsWith('{'))blocks.push(row);
    return row;
  }

  function completeLine(row,typed){
    const {body,pairs}=row;
    const parts=[];
    let pos=0,offset=0;
    while(pos<typed.length){
      const char=typed[pos];
      if(char===body[offset]){
        pos++;
        offset++;
        continue;
      }
      const inside=pairs.filter(pair=>pair.start<offset&&offset<=pair.end);
      if(!inside.some(pair=>pair.quoted)){
        if(/\s/.test(char)){pos++;continue}
        if(body[offset]===' '&&body[offset+1]===char&&!/\w \w/.test(body.slice(offset-1,offset+2))){
          offset++;
          continue;
        }
      }
      // A paired closer can be on either side of the caret. Fill the gap
      // before it, then keep matching the rest of the handwritten line.
      const pair=inside.find(pair=>body[pair.end]===char);
      if(!pair)break;
      parts.push({pos,preview:body.slice(offset,pair.end)});
      offset=pair.end;
    }
    // Move a closing token to the next line only if its opening token is
    // already present and the example continues the pair on a later line.
    const pending=typed.slice(pos).trim();
    const opening=pending==='}'?'{':pending===')'?'(':'';
    if(pending&&!row.open.some(i=>i<offset&&body[i]===opening))return;
    if(offset<body.length)parts.push({pos,preview:body.slice(offset)});
    let filled=typed.slice(0,pos);
    for(let i=parts.length-1;i>=0;i--){
      const part=parts[i];
      filled=filled.slice(0,part.pos)+part.preview+filled.slice(part.pos);
    }
    return {parts,filled,pending};
  }

  function build(steps,initial){
    // Comments describe the solution. Only executable lines are typing targets.
    const blocks=[];
    const model=steps.flatMap((step,index)=>step.snippet.split('\n').map(code)
      .filter(line=>line.trim()).map(text=>example(text,index,blocks)));
    function matchDocument(doc){
      let index=0;
      let diverged=false;
      for(let number=1;number<=doc.lines;number++){
        const line=doc.line(number);
        const typed=key(code(line.text));
        if(!typed)continue;
        if(typed!==model[index]?.match){
          diverged=typed!=='}'&&(!model[index]||!completeLine(model[index],line.text.trimStart()));
          break;
        }
        // An outer closing brace supplied by the editor can be several
        // levels below a still-empty inner block.
        if(typed==='}'&&number>1&&!doc.line(number-1).text.trim()&&
           line.text.search(/\S/)<model[index].text.search(/\S/))break;
        index++;
      }
      const expected=model[index];
      // A different approach can pass a concept check without matching the sample.
      if(!expected||diverged){
        const source=doc.toString();
        const missing=steps.findIndex(step=>!step.check(source));
        if(missing<0&&source.trimEnd().endsWith('}'))return {done:true,index:steps.length-1};
        if(!expected||missing!==expected.index){
          return {index:missing<0?steps.length-1:missing,done:false};
        }
      }
      return {index:expected.index,expected,done:false};
    }
    function suggestion(state,progress){
      if(!progress.expected||progress.done)return;
      const cursor=state.selection.main;
      if(!cursor.empty)return;
      const doc=state.doc;
      let line=doc.lineAt(cursor.head);
      const prefix=doc.sliceString(line.from,cursor.head);
      const suffix=doc.sliceString(cursor.head,line.to);
      const {text:target,body}=progress.expected;
      const before=doc.sliceString(0,line.from);
      let count=before.split('\n').filter(s=>code(s).trim()).length;
      const expectedAt=model.indexOf(progress.expected);
      // Only propose an edit where the caret is. Never replace handwritten logic.
      if(count>expectedAt||!/^[\s'"\]){};,]*$/.test(suffix))return;
      let completed=count<expectedAt;
      if(completed){
        // Finishing a line by hand can also finish several paired blocks.
        // Put the next hint after their closing braces, as Tab would do.
        if(code(line.text).trim())count++;
        while(count<expectedAt){
          if(line.number>=doc.lines||model[count].match!=='}')return;
          line=doc.line(line.number+1);
          if(line.text.trim()!=='}')return;
          count++;
        }
      }
      if((completed||!line.text.trim())&&body.startsWith('}')&&line.number<doc.lines&&
         doc.line(line.number+1).text===progress.expected.indent+'}'){
        line=doc.line(line.number+1);
        completed=false;
      }
      const input=line.text.trimStart();
      const draft=!completed&&completeLine(progress.expected,input);
      if(!completed&&!draft){
        const word=body.match(/^[a-z]+\b/)?.[0];
        const attempt=prefix.trimStart().match(/^[A-Za-z]+$/)?.[0];
        if(word&&attempt&&word.length>=3&&attempt.length>=3&&
           (word.toLowerCase()===attempt.toLowerCase()||
            word.length===attempt.length&&[...word].filter((c,i)=>attempt[i]!==c).length===1)){
          return {error:true,parts:[{preview:'检查拼写：'+word,at:cursor.head}]};
        }
        return;
      }
      let from=line.to,to=line.to,insert='',pending='',nextIndex=expectedAt;
      const parts=[];
      if(draft){
        from=line.to-input.length;
        insert=draft.filled;
        pending=draft.pending;
        nextIndex++;
        if(!input){
          from=line.from;
          insert=target;
          parts.push({at:cursor.head,preview:target.slice(Math.min(prefix.length,progress.expected.indent.length))});
        }else{
          for(const part of draft.parts)parts.push({at:from+part.pos,preview:part.preview});
        }
      }
      if(!parts.length){
        const next=model[nextIndex++];
        if(!next||line.number<doc.lines&&!/^\s*}?\s*$/.test(doc.line(line.number+1).text))return;
        parts.push({at:line.to,preview:next.text,below:true});
        insert+='\n'+next.text;
        if(pending===')')pending='';
      }
      let after=line.number;
      let closing=pending==='}'?(progress.expected.closing??progress.expected.indent+'}'):'';
      // Step over matching auto-paired braces. A brace at a shallower
      // indentation belongs to the enclosing block and stays in place.
      while(model[nextIndex]){
        const next=model[nextIndex];
        const following=closing||(after<doc.lines?doc.line(after+1).text:null);
        if(following?.trim()!=='}'||!next.text.startsWith(following)){
          if(following===null||following.trim()==='}'||pending===')')insert+='\n'+next.indent;
          break;
        }
        insert+='\n'+following;
        if(closing)closing='';
        else to=doc.line(++after).to;
        if(next.match!=='}')break; // e.g. the rest of "} while (...);"
        nextIndex++;
      }
      const anchor=from+insert.length;
      if(closing)insert+='\n'+closing;
      if(pending===')')insert+=')';
      return {parts,from,to,insert,anchor};
    }
    function layer(state,enabled,progress){
      if(!enabled)return {enabled:false,decorations:cm.Decoration.none};
      const prompt=suggestion(state,progress);
      const ranges=[];
      if(prompt){
        for(const part of prompt.parts){
          ranges.push(cm.Decoration.widget({
            widget:new Ghost(part.preview,part.below,prompt.error),
            side:1,block:!!part.below
          }).range(part.at));
        }
      }
      return {enabled,progress,prompt,decorations:cm.Decoration.set(ranges)};
    }
    const field=cm.StateField.define({
      create(state){return layer(state,initial,initial&&matchDocument(state.doc))},
      update(value,tr){
        const config=tr.effects.find(e=>e.is(toggle));
        if(!config&&!tr.docChanged&&!tr.selection)return value;
        const enabled=config?config.value:value.enabled;
        const progress=enabled&&(tr.docChanged||config?matchDocument(tr.newDoc):value.progress);
        return layer(tr.state,enabled,progress);
      },
      provide:f=>cm.EditorView.decorations.from(f,v=>v.decorations)
    });
    const get=view=>view.state.field(field);
    function accept(view){
      const prompt=get(view).prompt;
      if(!prompt||prompt.error||view.composing)return false;
      const {from,to,insert,anchor}=prompt;
      cm.closeCompletion(view);
      view.dispatch({changes:{from,to,insert},selection:{anchor},scrollIntoView:true,userEvent:'input.complete'});
      return true;
    }
    return {field,accept,get,enable:(view,value)=>view.dispatch({effects:toggle.of(value)})};
  }
  window.javaCoach={build};
})();
