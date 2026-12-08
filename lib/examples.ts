// Sample requests for the "Try an example" buttons. Written by the team to
// show different features; replace with real (anonymised) requests later.
export interface Example {
  id: string;
  name: string;
  text: string;
  reply?: string;
}

export const EXAMPLES: Example[] = [
  {
    id: "modern",
    name: "The classic: “modern website quickly”",
    text: "Hi, we need a modern website for our bakery quickly. Should look premium.",
    reply:
      "Thanks for asking! We need 5 pages: home, menu, about, gallery and contact. Please launch it by 20th January. Our budget is ₹25,000. We will provide the photos and menu text. We already have a domain on GoDaddy. 2 rounds of revisions is fine.",
  },
  {
    id: "simple-but",
    name: "Simple… with login and payments",
    text:
      "Hello! I want a simple website for my yoga studio. Users should be able to sign up, book classes and pay online through Razorpay. Also need an admin panel to update the class schedule myself. Need it ASAP, budget is tight. Colours should be green and white, similar to calm.com",
    reply:
      "Booking and payments are must-haves. Login and admin panel can come later. Deadline is 15th February. Budget around ₹40,000. You can write the text, I will send the photos.",
  },
  {
    id: "app",
    name: "Mobile app, two deadlines",
    text:
      "We are a small grocery shop in Chennai. Need a mobile app for Android where customers can order groceries, track orders and get notifications. Tamil and English both. No login needed, they can just order with phone number. Should be ready within 2 weeks, but launch before Pongal is a must. We will provide product details and photos.",
  },
  {
    id: "logo",
    name: "Logo request",
    text:
      "Need a logo for my new clothing brand 'Thread & Co'. Something unique and eye-catching. I need PNG and SVG files. Budget Rs 5000, 3 revisions. Can you deliver by next week?",
  },
  {
    id: "hinglish",
    name: "Hinglish WhatsApp message",
    text:
      "Bhai ek website banana hai coaching classes ke liye, 4 pages chahiye - home, courses, results aur contact. Contact form bhi chahiye. Jaldi chahiye, budget 15k hai. Content hum de denge.",
  },
];
