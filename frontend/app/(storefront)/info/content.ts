export type InfoSection = { title: string; paragraphs: string[]; id?: string };
export type InfoPage = { title: string; intro: string; sections: InfoSection[] };

export const information: Record<string, InfoPage> = {
  about: {
    title: "A new district for your next game",
    intro: "KeyDistrict is an independent gaming marketplace demo built for the Eneba Intern Assignment 2027.",
    sections: [
      { title: "Explore. Compare. Play with the demo.", paragraphs: ["Browse game keys and gift cards, compare seller offers and build a cart. The catalog shows platform, region, availability and EUR pricing so you can review an offer before trying checkout."] },
      { title: "Built to be transparent", paragraphs: ["Products, seller offers and activation credentials are fictional demonstration content. Checkout simulates a payment and can create a demo order, but no money changes hands and no usable game license is delivered. KeyDistrict is not affiliated with Eneba, game publishers or the payment brands shown here."] },
    ],
  },
  contact: {
    title: "Contact us",
    intro: "Found a problem or have feedback about KeyDistrict? The project repository is our public feedback channel.",
    sections: [
      { title: "Report a demo issue", paragraphs: ["Open the GitHub repository using the link below, then choose Issues to check existing reports or open a new one. Include the page URL, what you expected, what happened and your browser or screen size. A GitHub account may be required."] },
      { title: "Keep private information private", paragraphs: ["Do not post passwords, access tokens, personal details, order credentials or environment files in public issues. This assignment demo has no staffed customer support desk, live chat or guaranteed response time."] },
    ],
  },
  trust: {
    title: "Trust and transparency",
    intro: "A clear view of what is real, what is simulated and what you can expect from this project.",
    sections: [
      { title: "Illustrative ratings", paragraphs: ["The footer’s 4.8 out of 5 rating and star graphics are illustrative sample data. They are not collected customer reviews, a verified score or an independently assessed service rating. The presentation is inspired by familiar review widgets; KeyDistrict has no Trustpilot verification, endorsement or partnership."] },
      { title: "No real payments or activation keys", paragraphs: ["Payment logos illustrate familiar payment methods. None of those providers processes payments here. Do not enter real card details. Demo checkout can allocate fictional credentials to a demo order; these cannot activate games or redeem store credit."] },
      { title: "Open project, clear limits", paragraphs: ["The source repository documents the project and its implementation. The newsletter runs only in your browser and does not subscribe you. Social icons lead to local community information because no official KeyDistrict social accounts are connected."] },
    ],
  },
  faq: {
    title: "Frequently asked questions",
    intro: "The essentials before exploring the marketplace.",
    sections: [
      { title: "Can I buy a real game here?", paragraphs: ["No. KeyDistrict is a demonstration. Prices, offers and purchases illustrate a marketplace flow; payments are simulated and delivered credentials are fictional."] },
      { title: "Do I need an account?", paragraphs: ["You can browse and build a guest cart without signing in. Sign in to complete a demo purchase and view your own order history. Account creation may require email confirmation and can be subject to the authentication provider’s email delivery limits."] },
      { title: "Why do prices or availability change?", paragraphs: ["Offers depend on the catalog’s current price and available demo inventory. Review your cart before checkout. If a price or stock level changes, follow the message and review the updated cart before trying again."] },
      { title: "Which currency and language are available?", paragraphs: ["This storefront uses English and EUR. The footer indicator describes those settings; it is not a currency or language switcher."] },
    ],
  },
  "how-to-buy": {
    title: "How to buy — the demo walkthrough",
    intro: "Try the complete shopping journey without spending money.",
    sections: [
      { title: "1. Find your next game", paragraphs: ["Browse all games or gift cards, or search for a title. Use catalog filters to check platform, region and price. Open a product to compare its available seller offers."] },
      { title: "2. Review your offer and cart", paragraphs: ["Choose an available offer and add it to your cart. Check the quantity, platform, region and EUR total. Unavailable offers cannot be purchased. Sign in when prompted to continue with your account."] },
      { title: "3. Complete simulated checkout", paragraphs: ["Follow the cart’s demo checkout controls. No card details or real payment are required. If the cart changes or stock runs out, review the message and update your selection. On success, visit My orders to inspect the demo order and its fictional credentials."] },
    ],
  },
  activation: {
    title: "How to activate a game",
    intro: "KeyDistrict credentials are fictional and cannot activate a real product. The steps below explain the usual process for a genuine license obtained elsewhere.",
    sections: [
      { title: "Check the platform and region first", paragraphs: ["A game key is tied to its stated platform and may have regional restrictions. A gift card is store credit, not a game license. Check the product details and the platform’s own instructions before redeeming a genuine code."] },
      { title: "For a genuine Steam game key", paragraphs: ["Sign in to the official Steam desktop client, open Games, choose Activate a Product on Steam and follow the prompts. Only enter a legitimate key from a source you trust. Never share your password or authentication codes with a seller."] },
      { title: "Demo codes will not work", paragraphs: ["Do not enter KeyDistrict demo credentials into Steam or any other platform. To inspect what this project delivered, sign in and open your own order detail in My orders. No real entitlement is attached to it."] },
    ],
  },
  refunds: {
    title: "Refund policy for this demo",
    intro: "No real money is charged, so there is no monetary refund to request.",
    sections: [
      { title: "Before completing a demo order", paragraphs: ["You can change quantities or remove items from your shopping cart. Check platform, region and price before using simulated checkout."] },
      { title: "After completing a demo order", paragraphs: ["Demo orders remain in your account history. This version does not provide self-service cancellation, returns or a refund workflow. A failed checkout should show an error; if the outcome is uncertain, check My orders before trying again."] },
      { title: "Something went wrong?", paragraphs: ["Use the project’s GitHub issue tracker to report a reproducible problem without including private account information. This page describes only the assignment demo, not a policy for real digital-goods purchases."] },
    ],
  },
  news: {
    title: "Gaming news",
    intro: "A small editorial corner for the KeyDistrict demo. There is no live news feed connected.",
    sections: [
      { title: "Player guide · Know your edition", paragraphs: ["Before choosing a game, compare the base game with deluxe editions and bundles. Check whether extras are a soundtrack, cosmetic content or a separate expansion. A familiar cover does not guarantee identical contents."] },
      { title: "Player guide · Make your wishlist work harder", paragraphs: ["Start with the games you want to play, then compare current offers and regional restrictions. KeyDistrict’s Latest deals view shows offers with a price below their stored reference price; it is a demo catalog, not a live industry price tracker."] },
    ],
  },
  giveaways: {
    title: "Giveaways",
    intro: "There are no active giveaways, prize draws or reward campaigns on KeyDistrict.",
    sections: [
      { title: "No entry required — or available", paragraphs: ["This demo does not collect giveaway entries, issue prizes or send winner messages. Using the newsletter form does not enter you into a competition."] },
      { title: "Stay alert to impersonation", paragraphs: ["No official KeyDistrict social accounts are connected. A message asking for payment, a password or an authentication code to claim a KeyDistrict prize does not come from this demo. You can check the public project repository for project information."] },
    ],
  },
  community: {
    title: "A community in the making",
    intro: "KeyDistrict has no connected official social channels yet. These icons are a preview of a possible community, not links to unrelated accounts.",
    sections: [
      ...[["facebook", "Facebook"], ["instagram", "Instagram"], ["x", "X"], ["discord", "Discord"], ["youtube", "YouTube"]].map(([id, title]) => ({ id, title, paragraphs: [`Our ${title} presence is illustrative only. No official account, server or channel is available through this project.`] })),
      { title: "Share feedback respectfully", paragraphs: ["For now, use the GitHub repository for project feedback. Keep reports relevant and respectful, and leave private account or order information out of public discussions."] },
    ],
  },
  terms: {
    title: "Terms and conditions — demo use",
    intro: "KeyDistrict is an educational assignment project. Using it does not purchase a real game, gift card or other digital entitlement.",
    sections: [
      { title: "What the demo provides", paragraphs: ["The storefront lets you explore a fictional catalog, compare offers and complete simulated purchases. Displayed prices are in EUR. Payment-provider names and logos are illustrative; no real charge is made and no usable activation credential is sold."] },
      { title: "Accounts and responsible use", paragraphs: ["Use an account you control and keep its credentials private. Do not submit payment-card information, real activation keys or sensitive personal data. Do not attempt to access another user’s account or orders, interfere with the service or misuse the public feedback channel."] },
      { title: "Availability and ownership", paragraphs: ["This demonstration can change or become unavailable. No ongoing commercial service or support response time is promised. Brand names and logos belong to their owners. KeyDistrict is independent and has no implied publisher, payment-provider or review-platform endorsement."] },
    ],
  },
  privacy: {
    title: "Privacy notice",
    intro: "Use the demo with minimal personal information. Never submit card details or genuine activation credentials.",
    sections: [
      { title: "Account and order information", paragraphs: ["Authentication is provided by Supabase. Signing in uses your account email and authentication session. The marketplace stores account-linked cart and demo order information so you can return to your own cart and orders. Account passwords are handled by the authentication provider."] },
      { title: "Browser storage", paragraphs: ["The application uses browser storage for authentication sessions, a guest cart and checkout retry state. Signing out ends the current session; clearing browser storage can remove locally saved cart and retry information. It does not erase server-side account or order records."] },
      { title: "Newsletter and social links", paragraphs: ["The newsletter validates an email address locally and displays a simulation message. It does not store the submitted address, send it to a mailing service or subscribe you. Social icons lead to local information pages. The GitHub link takes you to an external service governed by its own privacy practices."] },
      { title: "Hosting and questions", paragraphs: ["The frontend, API, authentication and artwork are served using Vercel, Render, Supabase and Cloudinary. Requests necessarily reach the relevant hosting service, which may process operational request data. This demo has no self-service account deletion or privacy request form. For project questions, use the repository without posting personal information publicly."] },
    ],
  },
};
