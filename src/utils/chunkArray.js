export const chunkArray = (array, size) => {
  if (!Array.isArray(array) || array.length === 0) return [];
  if (!Number.isInteger(size) || size <= 0) return [array.slice()];

  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};
