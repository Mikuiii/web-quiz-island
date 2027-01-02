// CodeMirror is loaded only when a programming exercise opens.
(() => {
  'use strict';
  const cm = window.JavaCM;
  const setExecution = cm.StateEffect.define();
  const indentMark = cm.Decoration.mark({class:'cm-javaIndent'});
  function indents(doc) {
    const marks=[];
    for (let n=1;n<=doc.lines;n++) {
      const line=doc.line(n);
      const width=line.text.length-line.text.trimStart().length;
      if(width)marks.push(indentMark.range(line.from,line.from+Math.min(32,width)));
    }
    return cm.Decoration.set(marks);
  }
  const indentGuides=cm.StateField.define({
    create:state=>indents(state.doc),
    update:(value,tr)=>tr.docChanged?indents(tr.newDoc):value,
    provide:field=>cm.EditorView.decorations.from(field)
  });
  const executionLine = cm.StateField.define({
    create: () => cm.Decoration.none,
    update(value, transaction) {
      if (transaction.docChanged) return cm.Decoration.none;
      const marker = transaction.effects.find(effect => effect.is(setExecution));
      if (!marker) return value;
      if (!marker.value) return cm.Decoration.none;
      const from = transaction.state.doc.line(marker.value).from;
      return cm.Decoration.set([cm.Decoration.line({class: 'cm-executing'}).range(from)]);
    },
    provide: field => cm.EditorView.decorations.from(field)
  });
  const t = cm.tags;
  const fieldTag = t.special(t.propertyName);
  const methodTag = t.definition(t.function(t.variableName));
  const grammar = cm.javaLanguage.configure({props: [cm.styleTags({
    'MethodDeclaration/Definition ConstructorDeclaration/Definition': methodTag,
    'FieldDeclaration/VariableDeclarator/Definition FieldAccess/Identifier': fieldTag
  })]});
  const palette = cm.HighlightStyle.define([
    {tag: [t.keyword, t.modifier, t.self, t.standard(t.typeName), t.bool, t.null, t.separator], class: 'keyword'},
    {tag: [t.string, t.character], class: 'literal'},
    {tag: t.number, class: 'number'},
    {tag: t.comment, class: 'comment'},
    {tag: t.annotation, class: 'annotation'},
    {tag: fieldTag, class: 'field'},
    {tag: methodTag, class: 'method'}
  ]);
  const words = (words, type) => words.split(' ').map(label => ({label, type}));
  const snippets = [
    ['psvm', 'main 方法', 'public static void main(String[] args) {\n\t#{cursor}\n}'],
    ['main', '程序入口', 'public static void main(String[] args) {\n\t#{cursor}\n}'],
    ['sout', '输出一行', 'System.out.println(#{value});'],
    ['fori', '计数循环', 'for (int #{i} = 0; #{i} < #{limit}; #{i}++) {\n\t#{cursor}\n}'],
    ['if', '条件判断', 'if (#{condition}) {\n\t#{cursor}\n}']
  ].map(([label, detail, pattern]) => cm.snippetCompletion(pattern, {label, detail, type:'snippet', boost:3}));
  const options = [
    ...words('abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true try void while', 'keyword'),
    ...words('System String StringBuilder Math Integer Double Calendar Random ArrayList HashSet Scanner DateFormat FileReader FileWriter FileInputStream FileOutputStream IOException', 'class'),
    ...snippets
  ];
  const members = {
    'System.': words('out err in currentTimeMillis', 'property'),
    'System.out.': words('println print printf', 'method'),
    'System.err.': words('println print printf', 'method'),
    'Math.': words('max min abs pow round sqrt random', 'method')
  };
  function expandShortcut(view){
    // IDEA abbreviations also work when Tab is pressed before the popup opens.
    const {state}=view, cursor=state.selection.main;
    if(cursor.empty){
      const line=state.doc.lineAt(cursor.head);
      const key=state.sliceDoc(line.from,cursor.head).match(/^\s*(psvm|sout|fori)$/)?.[1];
      if(key){
        const entry=snippets.find(item=>item.label===key);
        entry.apply(view,entry,cursor.head-key.length,cursor.head);
        return true;
      }
    }
    return cm.acceptCompletion(view);
  }
  function complete(ctx) {
    const node=cm.syntaxTree(ctx.state).resolveInner(ctx.pos,-1);
    if (/Comment|StringLiteral|CharacterLiteral/.test(node.name)) return null;
    const prefix=ctx.matchBefore(/[\w$.]*/);
    if (!prefix || (!prefix.text && !ctx.explicit)) return null;
    const path=prefix.text.slice(0,prefix.text.lastIndexOf('.')+1);
    const choices=members[path] || options;
    return {from:prefix.from+path.length, options:choices, validFor:/^[\w$]*$/};
  }
  const theme = cm.EditorView.theme({
    '&': {color:'#bac7d5',backgroundColor:'#2b2b2b',fontSize:'var(--code-size,15px)'},
    '&.cm-focused': {outline:'none'},
    '.cm-scroller': {fontFamily:'"JetBrains Mono", Consolas, "Cascadia Mono", "Microsoft YaHei", monospace',lineHeight:'1.62',overflow:'visible',fontVariantLigatures:'none'},
    '.cm-content': {padding:'12px 0 5lh',caretColor:'#fff'},
    '.cm-line': {padding:'0 14px 0 8px'},
    '.cm-gutters': {backgroundColor:'#303030',color:'#90969d',borderRight:'1px solid #414141'},
    '.cm-lineNumbers .cm-gutterElement': {minWidth:'2.35em',paddingRight:'6px'},
    '.cm-activeLineGutter': {color:'#d1dae3',backgroundColor:'#373a3e'},
    '.cm-activeLine': {backgroundColor:'#32363b'},
    '.cm-cursor': {borderLeftColor:'#fff'},
    '&.cm-focused .cm-selectionBackground,.cm-selectionBackground': {backgroundColor:'#305486'},
    '&.cm-focused .cm-matchingBracket': {color:'#ffcc5b',backgroundColor:'#376047',outline:'1px solid #638960'},
    '.cm-selectionMatch': {backgroundColor:'#574e36'},
    '.cm-placeholder': {color:'#929ba4'},
    '.cm-tooltip': {backgroundColor:'#383b40',color:'#e2ebf5',border:'1px solid #545b64',maxWidth:'min(380px,76vw)'},
    '.cm-tooltip-autocomplete ul li[aria-selected]': {backgroundColor:'#335c89',color:'#fff'},
    '.cm-tooltip-autocomplete ul li': {padding:'4px 9px'},
    '.cm-completionLabel': {fontFamily:'Consolas,monospace'},
    '.cm-completionDetail': {fontFamily:'inherit',fontSize:'12px',color:'#c0ccdb',fontStyle:'normal'},
    '.cm-completionMatchedText': {color:'#ffcb75',textDecoration:'none'},
    '.cm-foldPlaceholder': {background:'#494d50',color:'#bdc8d3',border:'none'}
  }, {dark:true});
  function mount(parent, {source, change, position, run, maxLength, overLimit,steps,guided,onGuide,dock}) {
    const coach=window.javaCoach.build(steps,guided);
    let hasError=false;
    const view=new cm.EditorView({
      parent, doc:source, selection:{anchor:source.length},
      extensions:[
        grammar, cm.syntaxHighlighting(palette), theme, cm.lineNumbers(),cm.EditorView.lineWrapping,indentGuides,executionLine,coach.field,
        cm.EditorView.scrollMargins.of(view=>({
          top:dock.getBoundingClientRect().height+8, bottom:view.defaultLineHeight*2
        })),
        cm.history(), cm.indentOnInput(), cm.bracketMatching(), cm.closeBrackets(),
        cm.indentUnit.of('    '), cm.EditorState.tabSize.of(4), cm.foldGutter(),
        cm.highlightActiveLine(), cm.highlightActiveLineGutter(), cm.highlightSelectionMatches(),
        cm.drawSelection(), cm.highlightSpecialChars(),
        cm.autocompletion({override:[complete,cm.completeAnyWord],activateOnTypingDelay:95,defaultKeymap:false,
          tooltipClass:()=> 'javaCompletions', maxRenderedOptions:8}),
        cm.keymap.of([
          {key:'Mod-Enter',run:()=>{run();return true}},
          {key:'Tab',run:v=>coach.accept(v)||expandShortcut(v)},
          ...cm.closeBracketsKeymap,...cm.completionKeymap,...cm.defaultKeymap,
          ...cm.historyKeymap,...cm.foldKeymap,...cm.searchKeymap,cm.indentWithTab
        ]),
        cm.EditorView.contentAttributes.of({'aria-label':'Java 代码编辑器',spellcheck:'false',autocapitalize:'off',autocorrect:'off'}),
        cm.EditorState.changeFilter.of(tr=>{
          if(tr.newDoc.length<=maxLength)return true;
          overLimit();
          return false;
        }),
        cm.EditorView.updateListener.of(update=>{
          if(update.state.field(coach.field)!==update.startState.field(coach.field)){
            onGuide(update.state.field(coach.field));
          }
          if(update.docChanged){
            change(update.state.doc.toString(),update.transactions.some(tr=>tr.isUserEvent('undo')));
            if(hasError){
              hasError=false;
              queueMicrotask(()=>{if(view.dom.isConnected)view.dispatch(cm.setDiagnostics(view.state,[]))});
            }
          }
          if(update.selectionSet||update.docChanged){
            const at=update.state.selection.main.head;
            const line=update.state.doc.lineAt(at);
            position(line.number,at-line.from+1);
          }
        })
      ]
    });
    onGuide(coach.get(view));
    const lastLine=view.state.doc.lineAt(view.state.selection.main.head);
    position(lastLine.number,lastLine.length+1);
    function follow(number){
      if(!view.dom.isConnected)return;
      const line=number>0&&number<=view.state.doc.lines?number:0;
      view.dispatch({effects:setExecution.of(line)});
    }
    function jump(number){
      const line=view.state.doc.line(Math.max(1,Math.min(number,view.state.doc.lines)));
      view.dispatch({selection:{anchor:line.from,head:line.to},effects:cm.EditorView.scrollIntoView(line.from,{y:'center'})});
    }
    function diagnostic(number,message){
      hasError=!!number;
      const diagnostics=[];
      if(number){
        const line=view.state.doc.line(Math.min(number,view.state.doc.lines));
        diagnostics.push({from:line.from,to:line.to,message,severity:'error'});
      }
      view.dispatch(cm.setDiagnostics(view.state,diagnostics));
    }
    function replace(insert){
      cm.closeCompletion(view);
      view.dispatch({
        changes:{from:0,to:view.state.doc.length,insert},
        selection:{anchor:insert.length},userEvent:'input.replace'
      });
    }
    return {
      get:()=>view.state.doc.toString(),
      set:replace,
      guide:enabled=>coach.enable(view,enabled),
      accept:()=>coach.accept(view),
      undo:()=>cm.undo(view),redo:()=>cm.redo(view),
      destroy:()=>view.destroy(),jump,diagnostic,follow
    };
  }
  window.javaEditor={mount};
})();
