// Official contact details. Review URL still awaits the owner.
export const SITE = {
  name: "BEADWITHBLESSO",
  tagline: "Hand-beaded luxury bags & Bridal and Bridesmaids Bouquet",
  whatsapp: "2349138430288",
  email: "beadwithblesso@gmail.com",
  googleReviewUrl: "",
  socials: {
    instagram: "https://instagram.com/beadwithblesso",
    tiktok: "https://tiktok.com/@beadwithblesso",
    facebook: "https://facebook.com/beadwithblesso",
    pinterest: "https://pinterest.com/beadwithblesso",
  },
};

export function whatsappLink(message: string) {
  return `https://api.whatsapp.com/send/?phone=${SITE.whatsapp}&text=${encodeURIComponent(message)}`;
}
