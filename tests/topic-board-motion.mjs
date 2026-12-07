// Run against an already loaded workbench Page from ego-browser.
// Catches an instantaneous open/close and loss of uncommitted-selection isolation.
export async function verifyTopicBoardMotion(page) {
  return page.evaluate(async () => {
    const check = (ok, message) => { if (!ok) throw new Error(message); };
    const panel = document.getElementById('sourcePicker');
    const panelMotion = () => panel.getAnimations().find(a => a.effect?.target === panel && a.effect.getKeyframes().some(f => f.transform));
    const nextFrame = () => new Promise(requestAnimationFrame);
    const closed = () => new Promise(resolve => panel.addEventListener('close', resolve, { once: true }));
    if (panel.open) { const done = closed(); panel.close(); await done; }
    check(!matchMedia('(prefers-reduced-motion: reduce)').matches, 'Test needs normal motion preference');
    const before = JSON.stringify(state.projects);
    const roleBefore = role.id, tabBefore = tab;
    document.getElementById('topicBoardEntry').click();
    const opening = panelMotion();
    check(opening, '选题板打开时没有展开动画');
    await nextFrame();
    const startWidth = panel.getBoundingClientRect().width;
    await opening.finished;
    const fullWidth = panel.getBoundingClientRect().width;
    check(startWidth < fullWidth * .8, '选题板未从入口缩放展开');
    panel.querySelector('input[data-pick]').click();
    const done = closed();
    panel.querySelector('#pickerClose').click();
    check(panel.open, '选题板关闭时直接消失，未等待收回动画');
    await opening.ready;
    check(opening.playbackRate < 0, '选题板未沿展开路径反向收回');
    await done;
    check(!panel.open, '收回动画完成后面板仍然打开');
    check(JSON.stringify(state.projects) === before, '关闭选题板保存了未确认的选择');
    check(role.id === roleBefore && tab === tabBefore, '关闭选题板没有恢复原岗位');
    check(document.activeElement.id === 'topicBoardEntry', '关闭后焦点未返回选题板入口');
    document.getElementById('topicBoardEntry').click();
    await nextFrame();
    const quickDone = closed();
    panel.querySelector('#pickerClose').click();
    await quickDone;
    check(!panel.open && panel.getAnimations().length === 0, '快速开关后残留动画或面板');
    return { opening: 'pass', closing: 'pass', cancelledSelection: 'pass', rapidClose: 'pass', focus: 'pass' };
  });
}

// Use an in-memory project and suppress persistence/automatic writing only during this test.
// The native selection, apply handler, paper flight and writer UI remain real.
export async function verifyTopicBoardHandoff(page) {
  return page.evaluate(async () => {
    const check = (ok, message) => { if (!ok) throw new Error(message); };
    const panel = document.getElementById('sourcePicker'), desk = document.getElementById('desk');
    const close = async dialog => {
      if (!dialog.open) return;
      const done = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
      dialog.close(); await done;
    };
    await close(panel); await close(desk);
    const original = { state, role, tab, save, fromTopics: StudioWriterDemo.fromTopics };
    const stored = localStorage.getItem(KEY);
    state = { active: 'topic-motion-qa', projects: { 'topic-motion-qa': { name: '开合验收', brief: '', notes: {}, statuses: {}, edits: {}, extra: {}, incoming: [], reviews: [], ai: {} } } };
    save = () => {};
    StudioWriterDemo.fromTopics = () => {};
    try {
      document.getElementById('topicBoardEntry').click();
      const opening = panel.getAnimations().find(a => a.effect.getKeyframes().some(f => f.transform));
      await opening.finished;
      panel.querySelector('input[data-pick]').click();
      const handoff = panel.querySelector('#applyPicked').onclick(new MouseEvent('click'));
      check(panel.open, '确认后没有等待选题板收回');
      await handoff;
      check(!panel.open && desk.open, '收回后没有进入文案工位');
      check(state.projects[state.active].ai['copy:选题'].references.length === 1, '确认的选题没有交接到原生草稿');
      check(desk.querySelectorAll('.book-page-left .chosen-topic').length === 1, '交接的选题没有显示在书页中');
      await Promise.all(desk.getAnimations().map(a => a.finished.catch(() => {})));
      document.getElementById('browseTopics').click();
      const fromBook = panel.getAnimations().find(a => a.effect.getKeyframes().some(f => f.transform));
      check(fromBook, '从文案工位打开选题板时没有动画');
      await fromBook.finished;
      const cancelled = new Promise(resolve => panel.addEventListener('close', resolve, { once: true }));
      panel.dispatchEvent(new Event('cancel', { cancelable: true }));
      await cancelled;
      check(desk.open && !panel.open, '取消选题板时误关闭了文案工位');
      check(localStorage.getItem(KEY) === stored, '测试改动了浏览器保存的数据');
      return { handoff: 'pass', selectedNote: 'pass', writerEntry: 'pass', escape: 'pass', savedData: 'unchanged' };
    } finally {
      await close(panel); await close(desk);
      state = original.state; role = original.role; tab = original.tab; save = original.save;
      StudioWriterDemo.fromTopics = original.fromTopics; refreshProjects();
    }
  });
}
