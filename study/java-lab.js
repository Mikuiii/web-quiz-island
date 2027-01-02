(() => {
  'use strict';

  function mount({app,bank,chapters,state,selected,save,openLab,javaTokens,javaCode,icon,esc,toast,maxDraft,modal,loadJavaVisuals}) {
    const guides=window.javaGuides;
    const programIds=bank.map((q,i)=>q.p===5?i:-1).filter(i=>i>=0)
      .sort((a,b)=>bank[a].chapter-bank[b].chapter||bank[a].n-bank[b].n);
    const getGuide=i=>guides[bank[i].chapter+'-'+bank[i].n];
    const fileName=i=>bank[i].a.match(/public class (\w+)/)[1]+'.java';
    const id=Number(selected);
    const query=s=>app.querySelector(s);
    const completed=i=>state.lab[i]?.passed||state.lab[i]?.completed;
    if(!programIds.includes(id)){
      const entries=programIds.map(i=>{
        const question=bank[i],guide=getGuide(i),work=state.lab[i];
        const progress=work?.passed?'已通过':work?.completed?'继续重练':work?.text?.trim()?'继续练习':'开始练习';
        return `<button class="labChoice" data-act="lab:${i}">
          <span class="cupIcon" aria-hidden="true"></span>
          <span><small>第 ${question.chapter} 章 · ${question.extra?'补充练习':chapters[question.chapter]}</small>
          <strong>${esc(guide.title)}</strong></span>
          <span class="labStart ${work?.passed?'passed':''}">${progress} ${icon(work?.passed?'CircleCheck':'ChevronRight')}</span>
        </button>`;
      });
      app.innerHTML=`<div class="labLibrary">
        <div class="labTitle"><div><h1>Java 代码练习</h1><p>选择一道题，跟着步骤写或独立完成。</p></div>
        <span>通过 ${programIds.filter(completed).length} / ${entries.length}</span></div>
        <div class="labExercises">${entries.join('')}</div>
      </div>`;
      return {destroy(){}};
    }
    const question=bank[id],guide=getGuide(id),steps=guide.steps;
    const work=state.lab[id]??={text:''};
    work.guided??=true;
    work.step=Math.min(work.step||0,steps.length-1);
    let tab='problem';
    let animation,editor,disposed=false,running=null,errorLine;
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
      ${command('result','结果','ChevronDown','labResult','hidden title="查看运行结果"')}
      ${command('undo','','RotateCcw','tinyTool','aria-label="撤销" title="撤销（Ctrl+Z）"')}
      ${command('redo','','RotateCcw','tinyTool redo','aria-label="重做" title="重做（Ctrl+Y）"')}
      ${command('restart','重练','RefreshCw','labRestart','title="重新练习当前题"')}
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
          <div class="labDock">
            ${toolbar}
            <div class="coachLine" hidden>
              <div class="coachTop"><strong></strong>
                ${command('accept','补入此行 <kbd>Tab</kbd>','','coachAccept')}
                ${command('hint','提示','Lightbulb','coachHint')}
              </div>
              <div class="coachTask" aria-live="polite"></div>
              <div class="coachHelp" hidden></div>
            </div>
          </div>
          <div class="labEdit"></div>
          <div class="editorFooter"><span class="saveHint"></span>
            ${command('recover','恢复上次代码','History','recoverDraft','hidden')}
            <span class="shortcuts">psvm / sout + Tab 展开　Ctrl + Enter 运行</span><span class="cursorLocation">行 1 · 列 1</span></div>
          <div class="runPanel">
            <div class="consoleTop"><strong>运行结果</strong>
              ${command('stdin','标准输入','PencilLine','inputToggle','aria-expanded="false"')}
              <span class="runState" role="status"></span>
            </div>
            <textarea hidden aria-label="标准输入" class="standardIn" rows="2" maxlength="${maxDraft}" spellcheck="false" placeholder="每行输入一组数据"></textarea>
            <div class="runContent"></div>
          </div>
        </section>
      </div>
    </div>`;
    const panel=query('.labPanel'), output=query('.runContent'), runButton=query('[data-lab=run]');
    const stateText=query('.runState'), input=query('.standardIn');
    const byCommand=k=>query(`[data-lab="${k}"]`);
    const canvas=document.createElement('div');
    canvas.className='labTrace';
    const resultButton=byCommand('result');
    function waiting(){
      const hasCode=!!work.text.trim();
      byCommand('restart').disabled=!hasCode;
      byCommand('recover').hidden=hasCode||!work.previous;
      resultButton.hidden=true;
      if(!output.querySelector('.runHint'))output.innerHTML='<p class="runHint"></p>';
      const hint=!hasCode?'写好代码后点击「运行」。':
        question.chapter===10?'运行时将在虚拟目录提供 source.txt。':'点击「运行」查看当前代码的输出。';
      if(output.firstChild.textContent!==hint)output.firstChild.textContent=hint;
    }
    function idleCanvas(){
      canvas.className='labTrace idle';
      canvas.textContent=work.text.trim()?'运行代码后，这里会显示执行过程。':'在编辑器里写入代码后，就能查看动画。';
    }
    function clearAnimation(){
      animation?.destroy();
      animation=null;
      idleCanvas();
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
        query('.coachTask').hidden=progress.done;
        query('.coachTask').textContent=progress.done?'':step.task;
        query('.coachHelp').hidden=true;
        query('.coachHint').hidden=progress.done;
      }
      query('.coachAccept').hidden=!prompt||prompt.error;
    }
    function renderPanel(){
      byCommand('motion').hidden=!work.guided;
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
        if(!animation)idleCanvas();
        animation?.setVisible(true);
      }
      panel.scrollTop=0;
    }
    function showName(text){
      const name=text.match(/^\s*public\s+(?:final\s+)?class\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/mu);
      query('.fileName').textContent=name?name[1]+'.java':fileName(id);
    }
    function changed(text,undo){
      showName(text);
      work.text=text;
      if(work.passed)work.completed=true;
      const restored=undo&&text===work.previous?.text&&input.value===work.previous.stdin;
      work.passed=!!(restored&&work.previous.passed);
      invalidate();
      persist();
    }
    function invalidate(){
      clearTimeout(autoTimer);
      if(running)stopRun();
      waiting();
      if(animation||tab==='motion'){
        // CodeMirror finishes the edit before line decorations can change.
        const previous=animation;
        queueMicrotask(()=>{if(!disposed&&animation===previous)clearAnimation()});
      }
      if(stateText.dataset.result||prepared){
        stateText.textContent='等待运行';
        stateText.dataset.result='';
      }
      errorLine=0;
      if(work.guided&&tab==='motion'&&work.text.trim()){
        autoTimer=setTimeout(()=>{
          if(!running&&/}\s*$/.test(work.text)&&/\bmain\s*\(/.test(work.text))execute(true);
        },900);
      }
    }
    editor=window.javaEditor.mount(query('.labEdit'),{
      steps,guided:work.guided,onGuide:showStep,dock:query('.labDock'),
      source:work.text,change:changed,run:()=>{if(!running)execute()},
      maxLength:maxDraft,overLimit:()=>toast('代码最多 '+maxDraft+' 个字符'),
      position:(line,col)=>{query('.cursorLocation').textContent=`行 ${line} · 列 ${col}`}
    });
    function showResult(result,source){
      let kind=result.ok?'unknown':'error';
      let message=result.ok?'':result.message||'';
      let title=result.ok?'运行完成':'运行未完成';
      if(work.guided){
        const checked=result.ok?guide.verify(source,result.stdout):null;
        if(result.ok)message=result.message||checked.message;
        if(result.filesOk&&checked?.ok!==true)message+='\n'+checked.message;
        const passed=result.filesOk===false?false:checked?.ok;
        work.passed=result.ok&&passed===true;
        if(work.passed){kind='success';title='检查通过'}
        else if(passed===false){kind='error';title='结果待修正'}
        persist();
      }
      stateText.textContent=title;
      stateText.dataset.result=kind;
      errorLine=Number.isInteger(result.line)&&result.line>0?result.line:0;
      const jump=errorLine?command('jump',`第 ${errorLine} 行`,'ArrowRight','jumpError'):'';
      const raw=result.stdout||'';
      const err=result.stderr||'';
      output.innerHTML=`${raw?`<pre class="standardOut">${esc(raw.slice(0,40000))}</pre>`:''}
        ${raw.length>40000?'<small>只显示前 40,000 个字符</small>':''}
        ${message||jump?`<div class="resultNote ${kind}">${jump}${esc(message)}</div>`:''}
        ${err?`<pre class="standardError">${esc(err.slice(0,4000))}</pre>`:''}`;
      resultButton.hidden=false;
      resultButton.dataset.result=kind;
      if(errorLine)editor.diagnostic(errorLine,message||err);
      if(work.guided&&!result.ok){
        clearAnimation();
        canvas.className='labTrace';
        canvas.innerHTML=`<div class="labIssue" role="alert">
          <strong>${errorLine?'第 '+errorLine+' 行需要修改':'运行未完成'}</strong>
          <p>${esc(message||err)}</p>${errorLine?command('jump','定位到代码','ArrowRight','labLink'):''}</div>`;
      }
      output.scrollTop=0;
      if(!work.guided)query('.runPanel').scrollIntoView({block:'nearest'});
    }
    function endRun(){
      running=null;
      runButton.classList.remove('stopping');
      runButton.innerHTML=icon('Play')+'运行';
    }
    function stopRun(){
      window.javaRunner.stop();
      endRun();
      clearAnimation();
      stateText.textContent='已停止运行';
    }
    async function execute(background=false){
      clearTimeout(autoTimer);
      if(running){stopRun();return}
      const source=editor.get();
      if(!source.trim()){
        toast('请先在编辑器里写入代码');
        return;
      }
      const request={};
      running=request;
      runButton.innerHTML=icon('Pause')+'停止';
      runButton.classList.add('stopping');
      stateText.dataset.result='';
      stateText.textContent='准备运行…';
      errorLine=0;
      editor.diagnostic(0,'');
      output.replaceChildren();
      resultButton.hidden=true;
      try{
        let options={independent:true};
        if(work.guided){
          clearAnimation();
          tab='motion';
          renderPanel();
          canvas.textContent='正在准备动画…';
          if(!background&&getComputedStyle(query('.labBody')).display==='flex')query('.labSide').scrollIntoView({block:'start'});
          const ready=await loadJavaVisuals().then(()=>true,()=>false);
          if(disposed||running!==request)return;
          if(ready){
            canvas.className='labTrace';
            animation=window.javaMotion.player(canvas,question,source,javaTokens,editor.follow);
            animation.setVisible(tab==='motion');
            options=window.javaMotion.traceOptions(source,animation);
          }else{
            canvas.textContent='动画加载失败。点击「实时动画」重试，代码仍会运行。';
            options={};
          }
        }
        const result=await window.javaRunner.run(source,question,text=>{
          if(!disposed&&running===request)stateText.textContent=text;
        },input.value,options);
        if(disposed||running!==request)return;
        animation?.finish(result);
        showResult(result,source);
        if(animation?.truncated){
          const notice=document.createElement('small');
          notice.textContent='动画展示前 7,000 步，控制台显示实际运行结果。';
          output.append(notice);
        }
      }catch(e){
        if(!disposed&&running===request){
          const failure={ok:false,message:'运行环境启动失败，请重试。',stderr:String(e)};
          showResult(failure,source);
        }
      }finally{
        if(!disposed&&running===request)endRun();
      }
    }
    function onCommand(action){
      switch(action){
        case 'list':openLab();return;
        case 'guided':case 'free':
          if(work.guided===(action==='guided'))return;
          tab='problem';
          work.guided=action==='guided';
          invalidate();
          clearAnimation();
          editor.diagnostic(0,'');
          editor.guide(work.guided);
          persist();renderPanel();return;
        case 'problem':case 'reference':
          tab=action;renderPanel();return;
        case 'motion':{
          if(!work.guided)return;
          const again=tab==='motion';
          tab='motion';renderPanel();
          if(animation){
            if(again)animation.replay();
          }else if(!running&&editor.get().trim())execute();
          return;
        }
        case 'restart':
          if(!work.text.trim())return;
          work.previous={text:work.text,passed:!!work.passed,stdin:input.value};
          work.step=0;
          tab='problem';
          renderPanel();
          clearAnimation();
          editor.set('');
          query('.labShell').scrollIntoView({block:'start'});
          toast('已从头开始，可恢复上次代码');
          return;
        case 'recover':
          if(!work.previous||work.text.trim())return;
          editor.set(work.previous.text);
          work.passed=work.previous.passed&&input.value===work.previous.stdin;
          persist();
          return;
        case 'result':query('.runPanel').scrollIntoView({block:'end'});return;
        case 'accept':editor.accept();return;
        case 'hint':{
          const help=query('.coachHelp');
          help.textContent=steps[guideState.progress.index].hint;
          help.hidden=!help.hidden;
          return;
        }
        case 'use':
          if(editor.get()===question.a)return;
          if(!editor.get().trim()){editor.set(question.a);return}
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
          return;
        case 'run':execute();return;
      }
    }
    listen(app,'click',e=>{
      const action=e.target.closest('[data-lab]')?.dataset.lab;
      if(action)onCommand(action);
    });
    input.value=work.stdin||'';
    if(input.value){
      input.hidden=false;
      byCommand('stdin').setAttribute('aria-expanded','true');
    }
    listen(input,'input',()=>{
      work.stdin=input.value;
      if(work.passed)work.completed=true;
      work.passed=false;
      if(errorLine)editor.diagnostic(0,'');
      invalidate();
      persist();
    });
    renderPanel();
    showName(work.text);
    waiting();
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
