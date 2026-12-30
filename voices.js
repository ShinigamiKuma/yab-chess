// The King's voice line is not part of the public version. This stands in for it and stays silent.
const Voices = (() => {
  const sound = context => context.createBuffer(1, 2205, 22050);
  return { takes: [], sound, pick: () => 0 };
})();
