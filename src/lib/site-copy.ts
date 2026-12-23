export const DEFAULT_HERO_HEADLINE = "Fuel the movement.";
export const DEFAULT_HERO_DESCRIPTION =
  "Automotive culture. Exclusive experiences. Signature streetwear. Built for those who refuse to blend in.";
export const DEFAULT_ANNOUNCEMENT_BAR = "Pull up · Be seen · Rep your ride";
export const DEFAULT_ABOUT_HEADLINE = "BUILT IN THE HIGH DESERT.";
export const DEFAULT_ABOUT_COPY = [
  "Founded on May 1, 2025, in Victorville, California, Overtake Industries is an automotive lifestyle and entertainment brand built on ambition, individuality and a genuine passion for car culture.",
  "From exclusive automotive experiences and cinematic media to signature streetwear and performance-inspired products, OTI brings together individuals who share a passion for standing out and pushing boundaries.",
  "Our mission is to create a community where enthusiasts can connect, showcase their builds and represent a culture built on respect, creativity and determination.",
  "Born in Southern California. Driven by a vision that extends far beyond it.",
].join("\n\n");

export type SiteContent = {
  heroHeadline: string;
  heroDescription: string;
  announcementBar: string;
  aboutHeadline: string;
  aboutCopy: string;
};

export const DEFAULT_SITE_CONTENT: SiteContent = {
  heroHeadline: DEFAULT_HERO_HEADLINE,
  heroDescription: DEFAULT_HERO_DESCRIPTION,
  announcementBar: DEFAULT_ANNOUNCEMENT_BAR,
  aboutHeadline: DEFAULT_ABOUT_HEADLINE,
  aboutCopy: DEFAULT_ABOUT_COPY,
};

export const SITE_SETTING_KEYS = {
  heroHeadline: "hero_headline",
  heroDescription: "hero_description",
  announcementBar: "announcement_bar",
  aboutHeadline: "about_headline",
  aboutCopy: "about_copy",
} as const;
