(() => {
  'use strict';

  function mount({app,bank,chapters,state,selected,save,openLab,javaTokens,javaCode,icon,esc,toast,maxDraft,modal}) {
    const guides=window.javaGuides;
    const programIds=bank.map((q,i)=>q.p===5?i:-1).filter(i=>i>=0)
      .sort((a,b)=>bank[a].chapter-bank[b].chapter||bank[a].n-bank[b].n);
    const getGuide=i=>guides[bank[i].chapter+'-'+bank[i].n];
    const fileName=i=>bank[i].a.match(/public class (\w+)/)[1]+'.java';
    const id=Number(selected);
    const query=s=>app.querySelector(s);
    if(!programIds.includes(id)){
      const entries=programIds.map(i=>{
        const question=bank[i],guide=getGuide(i),work=state.lab[i];
        const progress=work?.passed?'已通过':work?.text?.trim()?'继续练习':'开始练习';
        return `<button class="labChoice" data-act="lab:${i}">
          <span class="cupIcon" aria-hidden="true"></span>
          <span><small>第 ${question.chapter} 章 · ${question.extra?'补充练习':chapters[question.chapter]}</small>
          <strong>${esc(guide.title)}</strong></span>
          <span class="labStart ${work?.passed?'passed':''}">${progress} ${icon(work?.passed?'CircleCheck':'ChevronRight')}</span>
        </button>`;
      });
      app.innerHTML=`<div class="labLibrary">
        <div class="labTitle"><div><h1>Java 代码练习</h1><p>选择一道题，跟着步骤写或独立完成。</p></div>
        <span>通过 ${programIds.filter(i=>state.lab[i]?.passed).length} / ${entries.length}</span></div>
        <div class="labExercises">${entries.join('')}</div>
      </div>`;
      return {destroy(){}};
    }
    const question=bank[id],guide=getGuide(id),steps=guide.steps;
    const work=state.lab[id]??={text:''};
    work.guided??=true;
    work.step=Math.min(work.step||0,steps.length-1);
    let tab=work.guided?'guide':'problem';
    let example,editor,disposed=false,running=false,version=0,errorLine;
    const abort=new AbortController();
    const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:abort.signal});
    const command=(key,label,symbol='',cls='',attrs='')=>
      `<button type="button" class="${cls}" data-lab="${key}" ${attrs}>${symbol?icon(symbol):''}${label}</button>`;
    const modes=`<div class="labModes" aria-label="练习方式">
      ${command('guided','跟着写')+command('free','独立写')}
    </div>`;
    const toolbar=`<div class="consoleTools">
      <span class="labFile"><span class="cupMini"></span><span class="fileName"></span></span>
      ${command('undo','','RotateCcw','tinyTool','aria-label="撤销" title="撤销（Ctrl+Z）"')}
      ${command('redo','','RotateCcw','tinyTool redo','aria-label="重做" title="重做（Ctrl+Y）"')}
      ${command('run','运行','Play','labRun','title="运行（Ctrl+Enter）"')}
    </div>`;
    app.innerHTML=`<div class="labShell">
      <div class="labHead">${command('list','选题','ChevronLeft','backToList')}
        <h1>${esc(guide.title)}</h1>${modes}
      </div>
      <div class="labBody">
        <aside class="labSide">
          <nav aria-label="练习资料">
            ${command('problem','题目')+command('guide','步骤')+command('motion','动画演示')+command('reference','参考代码')}
          </nav>
          <section class="labPanel"></section>
        </aside>
        <section class="labIDE" aria-label="Java 编辑与运行">
          ${toolbar}
          <div class="labEdit"></div>
          <div class="editorFooter"><span class="saveHint"></span><span class="shortcuts">psvm / sout + Tab 展开　Ctrl + Enter 运行</span><span class="cursorLocation">行 1 · 列 1</span></div>
          <div class="runPanel">
            <div class="consoleTop"><strong>运行结果</strong>
              ${command('stdin','标准输入','PencilLine','inputToggle','aria-expanded="false"')}
              <span class="runState" role="status"></span>
            </div>
            <textarea hidden aria-label="标准输入" class="standardIn" rows="2" spellcheck="false" placeholder="每行输入一组数据"></textarea>
            <div class="runContent"><p class="runHint">${question.chapter===10?'运行时将在虚拟目录提供 source.txt，检查两个副本。':'点击「运行」编译并执行你的代码。首次运行需下载 Java 环境。'}</p></div>
          </div>
        </section>
      </div>
    </div>`;
    const panel=query('.labPanel'), output=query('.runContent'), runButton=query('[data-lab=run]');
    const stateText=query('.runState'), input=query('.standardIn');
    const byCommand=k=>query(`[data-lab="${k}"]`);
    function persist(){
      const saved=save();
      query('.saveHint').textContent=saved?'已保存到本机':'保存失败，请备份';
    }
    function instructions(){
      const step=steps[work.step];
      const last=work.step===steps.length-1;
      return `<div class="guideStep">
        <div class="guideStatus">第 ${work.step+1} / ${steps.length} 步
          <span>${steps.map((_,i)=>`<i class="${i<=work.step?'done':''}"></i>`).join('')}</span>
        </div>
        <h2>${esc(step.title)}</h2><p>${esc(step.task)}</p>
        <div class="guideFeedback" role="status"></div>
        <details class="hint"><summary>${icon('Lightbulb')}思路提示</summary><p>${esc(step.hint)}</p></details>
        <details class="snippet"><summary>查看本步代码</summary>${javaCode(step.snippet)}
          ${command('insert','追加本步代码','PencilLine','labLink')}</details>
        <div class="stepActions">
          ${command('prev','上一步','ChevronLeft','btn',work.step?'':'disabled')}
          ${command('check',last?'检查并运行':'检查并继续','','btn primary')}
        </div>
      </div>`;
    }
    function renderPanel(){
      example?.destroy();
      example=null;
      byCommand('guided').setAttribute('aria-pressed',String(work.guided));
      byCommand('free').setAttribute('aria-pressed',String(!work.guided));
      byCommand('guide').hidden=!work.guided;
      for(const btn of app.querySelectorAll('.labSide nav button')){
        btn.setAttribute('aria-pressed',String(btn.dataset.lab===tab));
      }
      if(tab==='problem'){
        panel.innerHTML=`<p class="questionChapter">第 ${question.chapter} 章 · ${chapters[question.chapter]}${question.extra?' · 补充练习':''}</p>
          <p class="labPrompt">${esc(question.q)}</p>${work.guided?command('guide','回到步骤','ArrowRight','labLink'):''}`;
      }else if(tab==='guide')panel.innerHTML=instructions();
      else if(tab==='reference'){
        panel.innerHTML=`${command('use','放入编辑器','FileText','labLink')}${javaCode(question.a)}<p>${esc(question.e)}</p>`;
      }else if(window.javaMotion){
        panel.replaceChildren();
        example=window.javaMotion.mount(panel,question,javaTokens);
      }else panel.innerHTML=`<p>动画暂时未加载。${command('motion','重新查看','','labLink')}</p>`;
      panel.scrollTop=0;
    }
    function feedback(text,type=''){
      const hint=query('.guideFeedback');
      if(!hint)return;
      hint.className='guideFeedback '+type;
      hint.textContent=text;
    }
    function showName(text){
      const name=text.match(/^\s*public\s+(?:final\s+)?class\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/mu);
      query('.fileName').textContent=name?name[1]+'.java':fileName(id);
    }
    function changed(text){
      version++;
      showName(text);
      work.text=text;
      work.passed=false;
      feedback('');
      if(!running&&stateText.textContent){
        stateText.textContent='代码已修改';
        stateText.dataset.result='';
      }
      if(errorLine){
        query('.jumpError')?.remove();
        errorLine=0;
      }
      persist();
    }
    editor=window.javaEditor.mount(query('.labEdit'),{
      source:work.text,change:changed,run:()=>{if(!running)execute()},
      maxLength:maxDraft,overLimit:()=>toast('代码最多 '+maxDraft+' 个字符'),
      position:(line,col)=>{query('.cursorLocation').textContent=`行 ${line} · 列 ${col}`}
    });
    function showResult(result,source){
      const verification=result.ok?guide.verify(source,result.stdout):null;
      let message=result.message||'';
      if(result.ok&&typeof result.filesOk!=='boolean')message=verification.message;
      if(result.filesOk&&verification.ok!==true)message+='\n'+verification.message;
      const passed=result.filesOk===false?false:verification?.ok;
      work.passed=result.ok&&passed===true;
      const kind=work.passed?'success':result.ok&&passed==null?'unknown':'error';
      const title=result.ok?(work.passed?'检查通过':passed===false?'结果待修正':'运行完成'):'运行未完成';
      stateText.textContent=title;
      stateText.dataset.result=kind;
      errorLine=Number.isInteger(result.line)&&result.line>0?result.line:0;
      const jump=errorLine?command('jump',`第 ${errorLine} 行`,'ArrowRight','jumpError'):'';
      const raw=result.stdout||'';
      const err=result.stderr||'';
      output.innerHTML=`${raw?`<pre class="standardOut">${esc(raw.slice(0,40000))}</pre>`:''}
        ${raw.length>40000?'<small>只显示前 40,000 个字符</small>':''}
        <div class="resultNote ${kind}">${jump}${esc(message)}</div>
        ${err?`<pre class="standardError">${esc(err.slice(0,4000))}</pre>`:''}`;
      if(errorLine)editor.diagnostic(errorLine,message||err);
      output.scrollTop=0;
      persist();
    }
    async function execute(){
      if(running){window.javaRunner.stop();return}
      const source=editor.get(),start=version;
      if(!source.trim()){
        output.innerHTML='<p class="runHint">先写一段包含 main 方法的程序，再运行。</p>';
        return;
      }
      running=true;
      runButton.innerHTML=icon('Pause')+'停止';
      runButton.classList.add('stopping');
      stateText.dataset.result='';
      stateText.textContent='准备运行…';
      errorLine=0;
      editor.diagnostic(0,'');
      output.replaceChildren();
      if(matchMedia('(max-width:820px)').matches)query('.runPanel').scrollIntoView({block:'nearest'});
      try{
        const result=await window.javaRunner.run(source,question,text=>{
          if(!disposed)stateText.textContent=text;
        },input.value);
        if(disposed)return;
        if(start!==version){
          stateText.textContent='代码已修改，请重新运行';
          return;
        }
        showResult(result,source);
      }catch(e){
        if(!disposed)showResult({ok:false,message:'运行环境启动失败，请重试。',stderr:String(e)},source);
      }finally{
        running=false;
        if(!disposed){
          runButton.classList.remove('stopping');
          runButton.innerHTML=icon('Play')+'运行';
        }
      }
    }
    function onCommand(action){
      switch(action){
        case 'list':openLab();return;
        case 'guided':case 'free':
          work.guided=action==='guided';
          tab=work.guided?'guide':'problem';
          persist();renderPanel();return;
        case 'problem':case 'reference':case 'motion':case 'guide':
          tab=action;renderPanel();return;
        case 'prev':
          work.step=Math.max(0,work.step-1);
          persist();renderPanel();return;
        case 'check':{
          if(running)return;
          const step=steps[work.step];
          if(!step.check(editor.get())){
            feedback(step.hint,'needsWork');
            query('.guideFeedback').scrollIntoView({block:'nearest'});
            return;
          }
          if(work.step===steps.length-1){execute();return}
          work.step++;
          persist();
          renderPanel();
          feedback('上一步已完成。','passed');
          return;
        }
        case 'insert':{
          const snippet=steps[work.step].snippet;
          const current=editor.get();
          if(current.includes(snippet)&&steps[work.step].check(current)){toast('编辑器里已有这段代码');return}
          editor.append((current&&!current.endsWith('\n')?'\n':'')+snippet);
          return;
        }
        case 'use':
          if(!editor.get().trim()||editor.get()===question.a){editor.set(question.a);return}
          modal('使用参考代码？','<p>将替换编辑器里的内容。可以用撤销恢复上一次编辑。</p>',
            '<button class="btn" data-act="close">取消</button><button class="btn primary" id="insertSample">替换</button>');
          listen(document.getElementById('insertSample'),'click',()=>{
            document.getElementById('sheet').close();
            editor.set(question.a);
          });
          return;
        case 'jump':editor.jump(errorLine);return;
        case 'undo':editor.undo();return;
        case 'redo':editor.redo();return;
        case 'stdin':
          input.hidden=!input.hidden;
          byCommand('stdin').setAttribute('aria-expanded',String(!input.hidden));
          if(!input.hidden)input.focus();
          return;
        case 'run':execute();return;
      }
    }
    listen(app,'click',e=>{
      const action=e.target.closest('[data-lab]')?.dataset.lab;
      if(action)onCommand(action);
    });
    renderPanel();
    showName(work.text);
    persist();
    return {destroy(){
      disposed=true;
      abort.abort();
      example?.destroy();
      editor.destroy();
      if(running)window.javaRunner.stop();
    }};
  }
  window.javaLab={mount};
})();
