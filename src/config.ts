import type {
	ExpressiveCodeConfig,
	LicenseConfig,
	NavBarConfig,
	ProfileConfig,
	SiteConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

export const siteConfig: SiteConfig = {
	title: "Ahmed Alnajjar",
	subtitle: "Security write-ups & research",
	lang: "en",
	themeColor: {
		hue: 250, // cyan — same as the reference site
		fixed: true,
	},
	banner: {
		enable: true,
		src: "assets/images/demo-banner.png", // TODO: replace with your own banner (src/assets/images/)
		position: "center",
		credit: {
			enable: false,
			text: "",
			url: "",
		},
	},
	toc: {
		enable: true,
		depth: 2,
	},
	favicon: [],
};

export const navBarConfig: NavBarConfig = {
	links: [
		LinkPreset.Home,
		LinkPreset.About,
		{
			name: "GitHub",
			url: "https://github.com/ahmedalnajjar00",
			external: true,
		},
	],
};

export const profileConfig: ProfileConfig = {
	avatar: "assets/images/avatar.png",
	name: "Ahmed Alnajjar",
	bio: "Penetration Tester & Bug Hunter · Web, API & Mobile (Android/iOS) · Network / Active Directory",
	links: [
		{
			name: "GitHub",
			icon: "fa6-brands:github",
			url: "https://github.com/ahmedalnajjar00",
		},
		{
			name: "LinkedIn",
			icon: "fa6-brands:linkedin",
			url: "https://linkedin.com/in/ahmed-alnajjar-5b2801259",
		},
	],
};

export const licenseConfig: LicenseConfig = {
	enable: false,
	name: "CC BY-NC-SA 4.0",
	url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	theme: "github-dark",
};
