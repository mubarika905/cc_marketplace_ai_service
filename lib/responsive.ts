export function responsive(src: string) {
  if (/^\/item-([1-9]|1[0-2])\.webp$/.test(src))
    return {
      srcSet: src.replace("/item-", "/small-") + " 320w, " + src + " 555w",
      sizes: "(max-width: 700px) 48vw, 26vw",
      width: 555,
      height: 695,
    };
  if (/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//.test(src))
    return {
      srcSet: [320, 640, 960]
        .map(
          (w) =>
            src.replace(
              "/upload/",
              "/upload/f_auto,q_auto,c_limit,w_" + w + "/",
            ) +
            " " +
            w +
            "w",
        )
        .join(", "),
      sizes: "(max-width: 700px) 48vw, 26vw",
    };
  return {};
}
