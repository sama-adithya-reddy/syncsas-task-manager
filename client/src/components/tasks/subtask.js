let tempId = 0;
export const newSubtask = (title) => ({ key: `new-${(tempId += 1)}`, title, completed: false });
