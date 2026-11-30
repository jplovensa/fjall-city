export function makeLabConversations(ui, world, onOpen, openExhibit) {
  const dialog=ui["lab-dialog"];
  const prompt=ui["lab-talk"];
  const exhibit=ui["lab-person-exhibit"];
  let nearby, guest;
  function close() {
    if (dialog.open) dialog.close();
    world.talkingTo=undefined;
    guest=undefined;
    nearby=undefined;
    prompt.hidden=true;
  }
  function talk() {
    if (!nearby || dialog.open) return false;
    guest=nearby;
    world.talkingTo=guest.id;
    onOpen();
    ui["lab-person"].textContent=guest.name;
    ui["lab-person-role"].textContent=guest.role;
    ui["lab-answer"].textContent="What would you like to explore?";
    ui["lab-topics"].replaceChildren(...guest.topics.map(([question,answer])=>{
      const button=document.createElement("button");
      button.type="button";
      button.textContent=question;
      button.setAttribute("aria-pressed","false");
      button.addEventListener("click",()=>{
        for (const topic of ui["lab-topics"].children) topic.setAttribute("aria-pressed",String(topic===button));
        ui["lab-answer"].textContent=answer;
      });
      return button;
    }));
    exhibit.hidden=!guest.exhibit;
    dialog.showModal();
    return true;
  }
  exhibit.addEventListener("click",()=>{
    if (!guest?.exhibit) return;
    const key=guest.exhibit;
    close();
    openExhibit(key);
  });
  prompt.addEventListener("click",talk);
  dialog.addEventListener("close",()=>{ if (!dialog.open) close(); });
  return {
    close, talk,
    active:()=>dialog.open,
    frame(enabled) {
      const person=enabled ? world.crowdContact?.() : undefined;
      if (person===nearby) return;
      nearby=person;
      prompt.hidden=!person;
      if (person) prompt.textContent="Talk to "+person.name;
    },
  };
}
