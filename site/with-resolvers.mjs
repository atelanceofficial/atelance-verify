/* PDF.js needs this function in the page and in its worker. Safari before 17.4, Firefox before 121 and Chrome before 119 don't have it. */
Promise.withResolvers ??= function () {
  let resolve, reject;
  const promise = new this((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
