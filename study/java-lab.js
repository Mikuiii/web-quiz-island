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
    let tab='problem';
    let animation,editor,disposed=false,running=false,version=0,errorLine;
    let autoTimer,prepared=false,guideState;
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
            ${command('problem','题目')+command('motion','实时动画')+command('reference','参考代码')}
          </nav>
          <section class="labPanel"></section>
        </aside>
        <section class="labIDE" aria-label="Java 编辑与运行">
          ${toolbar}
          <div class="coachLine" hidden>
            <div class="coachTop"><strong></strong>
              ${command('accept','补入此行 <kbd>Tab</kbd>','','coachAccept')}
              ${command('hint','提示','Lightbulb','coachHint')}
            </div>
            <div class="coachTask" aria-live="polite"></div>
            <div class="coachHelp" hidden></div>
          </div>
          <div class="labEdit"></div>
          <div class="editorFooter"><span class="saveHint"></span><span class="shortcuts">psvm / sout + Tab 展开　Ctrl + Enter 运行</span><span class="cursorLocation">行 1 · 列 1</span></div>
          <div class="runPanel">
            <div class="consoleTop"><strong>运行结果</strong>
              ${command('stdin','标准输入','PencilLine','inputToggle','aria-expanded="false"')}
              <span class="runState" role="status"></span>
            </div>
            <textarea hidden aria-label="标准输入" class="standardIn" rows="2" spellcheck="false" placeholder="每行输入一组数据"></textarea>
            <div class="runContent"><p class="runHint">${question.chapter===10?'运行时将在虚拟目录提供 source.txt，检查两个副本。':'点击「运行」查看代码执行动画和实际输出。'}</p></div>
          </div>
        </section>
      </div>
    </div>`;
    const panel=query('.labPanel'), output=query('.runContent'), runButton=query('[data-lab=run]');
    const stateText=query('.runState'), input=query('.standardIn');
    const byCommand=k=>query(`[data-lab="${k}"]`);
    const canvas=document.createElement('div');
    canvas.className='labTrace';
    function clearAnimation(){
      animation?.destroy();
      animation=null;
      canvas.replaceChildren();
    }
    function persist(){
      const saved=save();
      query('.saveHint').textContent=saved?'已保存到本机':'保存失败，请备份';
    }
    function showStep(state){
      const line=query('.coachLine');
      line.hidden=!state.enabled;
      if(!state.enabled)return;
      const {progress,prompt}=state;
      const step=steps[progress.index];
      const next=progress.index+':'+progress.done;
      work.step=progress.index;
      guideState=state;
      if(line.dataset.step!==next){
        line.dataset.step=next;
        line.querySelector('strong').textContent=progress.done?'步骤已完成':`${progress.index+1} / ${steps.length}　${step.title}`;
        query('.coachTask').textContent=progress.done?'点击运行，检查输出和执行动画。':step.task;
        query('.coachHelp').hidden=true;
        query('.coachHint').hidden=progress.done;
      }
      query('.coachAccept').hidden=!prompt||prompt.error;
    }
    function renderPanel(){
      if(tab!=='motion'){
        clearTimeout(autoTimer);
        animation?.setVisible(false);
      }
      byCommand('guided').setAttribute('aria-pressed',String(work.guided));
      byCommand('free').setAttribute('aria-pressed',String(!work.guided));
      for(const btn of app.querySelectorAll('.labSide nav button')){
        btn.setAttribute('aria-pressed',String(btn.dataset.lab===tab));
      }
      if(tab==='problem'){
        panel.innerHTML=`<p class="questionChapter">第 ${question.chapter} 章 · ${chapters[question.chapter]}${question.extra?' · 补充练习':''}</p>
          <p class="labPrompt">${esc(question.q)}</p>`;
      }
      else if(tab==='reference'){
        panel.innerHTML=`${command('use','放入编辑器','FileText','labLink')}${javaCode(question.a)}<p>${esc(question.e)}</p>`;
      }else{
        panel.replaceChildren(canvas);
        animation?.setVisible(true);
      }
      panel.scrollTop=0;
    }
    function showName(text){
      const name=text.match(/^\s*public\s+(?:final\s+)?class\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/mu);
      query('.fileName').textContent=name?name[1]+'.java':fileName(id);
    }
    function changed(text){
      showName(text);
      work.text=text;
      work.passed=false;
      invalidate();
      persist();
    }
    function invalidate(){
      version++;
      clearTimeout(autoTimer);
      if(running)window.javaRunner.stop();
      if(animation||tab==='motion'){
        // CodeMirror finishes the edit before line decorations can change.
        const previous=animation;
        queueMicrotask(()=>{if(!disposed&&animation===previous)clearAnimation()});
      }
      if(stateText.dataset.result||prepared){
        stateText.textContent='等待运行';
        stateText.dataset.result='';
      }
      if(errorLine){query('.jumpError')?.remove();errorLine=0}
      if(tab==='motion'&&work.text.trim()){
        autoTimer=setTimeout(()=>{
          if(!running&&/}\s*$/.test(work.text)&&/\bmain\s*\(/.test(work.text))execute(true);
        },900);
      }
    }
    editor=window.javaEditor.mount(query('.labEdit'),{
      steps,guided:work.guided,onGuide:showStep,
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
    async function execute(background=false,sample=false){
      clearTimeout(autoTimer);
      if(running){window.javaRunner.stop();return}
      const source=sample?question.a:editor.get(),start=version;
      if(!source.trim()){
        output.innerHTML='<p class="runHint">先写一段包含 main 方法的程序，再运行。</p>';
        return;
      }
      running=true;
      animation?.destroy();
      const active=window.javaMotion.player(canvas,question,source,javaTokens,sample?undefined:editor.follow);
      animation=active;
      if(tab!=='motion'){tab='motion';renderPanel()}
      runButton.innerHTML=icon('Pause')+'停止';
      runButton.classList.add('stopping');
      stateText.dataset.result='';
      stateText.textContent='准备运行…';
      errorLine=0;
      editor.diagnostic(0,'');
      output.replaceChildren();
      if(!background && matchMedia('(max-width:840px)').matches)query('.labSide').scrollIntoView({block:'start'});
      try{
        const result=await window.javaRunner.run(source,question,text=>{
          if(!disposed&&start===version){
            stateText.textContent=text;
          }
        },input.value,window.javaMotion.traceOptions(source,active));
        if(disposed)return;
        if(start!==version){
          stateText.textContent='等待运行';
          return;
        }
        active.finish(result);
        if(sample){
          stateText.textContent=result.ok?'参考代码演示':'演示未完成';
          output.textContent=result.ok?(result.stdout||result.message||'运行结束'):result.message;
        }else showResult(result,source);
        if(active.truncated){
          const notice=document.createElement('small');
          notice.textContent='动画展示前 7,000 步，控制台显示实际运行结果。';
          output.append(notice);
        }
      }catch(e){
        if(!disposed&&start===version){
          const failure={ok:false,message:'运行环境启动失败，请重试。',stderr:String(e)};
          active.finish(failure);
          showResult(failure,source);
        }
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
          editor.guide(work.guided);
          persist();renderPanel();return;
        case 'problem':case 'reference':
          tab=action;renderPanel();return;
        case 'motion':
          tab='motion';renderPanel();
          if(animation)animation.replay();
          else if(!running)execute(false,!editor.get().trim());
          return;
        case 'accept':editor.accept();return;
        case 'hint':{
          const help=query('.coachHelp');
          help.textContent=steps[guideState.progress.index].hint;
          help.hidden=!help.hidden;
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
    listen(input,'input',invalidate);
    renderPanel();
    showName(work.text);
    persist();
    stateText.textContent='准备浏览器编译器…';
    window.javaRunner.prepare().then(ok=>{
      prepared=ok;
      if(!disposed&&!running&&!stateText.dataset.result){
        stateText.textContent=ok?'编译器就绪':'运行时重试加载';
      }
    });
    return {destroy(){
      disposed=true;
      clearTimeout(autoTimer);
      abort.abort();
      animation?.destroy();
      editor.destroy();
      if(running)window.javaRunner.stop();
    }};
  }
  window.javaLab={mount};
})();
