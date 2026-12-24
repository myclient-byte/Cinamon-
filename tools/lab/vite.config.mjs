export default { root: new URL('.', import.meta.url).pathname, server: { port: 5199, fs: { allow: ['../..'] } } };
