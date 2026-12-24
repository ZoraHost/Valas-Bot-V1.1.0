let busy = false;

export const renderLock = {
  acquire() {
    if (busy) return false;
    busy = true;
    return true;
  },
  release() {
    busy = false;
  },
};
