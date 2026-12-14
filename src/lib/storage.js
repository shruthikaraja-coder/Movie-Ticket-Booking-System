// Small client-side helpers: recently viewed movies + pending checkout.
const RV = 'sf_recent';
export const recent = {
  get: () => {
    try {
      return JSON.parse(localStorage.getItem(RV)) || [];
    } catch {
      return [];
    }
  },
  push(id) {
    const list = [id, ...recent.get().filter((x) => x !== id)].slice(0, 12);
    localStorage.setItem(RV, JSON.stringify(list));
  },
  clear: () => localStorage.removeItem(RV),
};

const CK = 'sf_checkout';
export const checkout = {
  get: () => {
    try {
      return JSON.parse(sessionStorage.getItem(CK));
    } catch {
      return null;
    }
  },
  set: (v) => sessionStorage.setItem(CK, JSON.stringify(v)),
  clear: () => sessionStorage.removeItem(CK),
};
