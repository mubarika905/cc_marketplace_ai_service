export const info = {
  about: [
    "About YourTracksuit",
    "about",
    "Getting dressed for a cool morning should be simple. YourTracksuit brings fleece hoodies, sweatpants, tracksuits, shirts and shorts together so you can compare a single layer with a coordinated set.\n\nOur approach starts with the fit. Look at garment measurements, fabric blends and leg shapes before you choose. A wide leg, a cuff and a tapered ankle can make the same size feel very different.\n\nFor a group, start with the style and a size breakdown. Share your artwork and delivery goal so we can review quantities, placement and pricing together.",
  ],
  shipping: [
    "US shipping",
    "shipping-policy",
    "We accept US delivery addresses. Review the shipping service, cost and estimate at checkout before paying. Processing and transit estimates can change during busy periods.\n\nCheck your address before ordering. If it needs correcting, contact us right away with the order number. Once dispatched, use your tracking link for updates. Contact us if tracking stops or a package is marked delivered but missing.\n\nFor custom or wholesale work, confirm artwork, production time and shipping dates in your written quote before approving the order.",
  ],
  returns: [
    "Returns & exchanges",
    "returns-exchanges",
    "Open order tracking with your order details and request a return or exchange before sending anything back. Include the item, size and reason. Keep unworn pieces with their tags and original packaging until we send instructions.\n\nFor damaged or incorrect pieces, keep the packaging and contact us with the order number and photos. We review replacement availability, shipping costs and refund eligibility before confirming the next step.\n\nApproved payment refunds go back through the original payment service. Posting times depend on your payment provider. Check any custom or bulk return conditions in your quote before approving artwork.",
  ],
  privacy: [
    "Privacy notice",
    "privacy-policy",
    "We use contact details, order information and shipping addresses to process purchases and respond to requests. Account records, saved items and rewards support your shopping preferences. Payment information is handled through our payment provider.\n\nWe share information with the providers needed to host the store, send messages, process payments and deliver orders. Artwork submitted for a quote is used to assess and fulfill your request. Only submit designs you have permission to use.\n\nWe use browser storage for your bag, sign-in and preferences. When optional measurement is enabled, you can allow or decline analytics and change your choice in the store footer. Marketing messages include an unsubscribe option.\n\nContact us to request access, corrections or deletion. We may need to verify your identity and keep transaction records for accounting, dispute handling or other required purposes.",
  ],
} as const;
export type Topic = keyof typeof info;
export const pathFor = (key: string) =>
  Object.hasOwn(info, key)
    ? "/" + info[key as Topic][1] + "/"
    : "/help/" + key + "/";
