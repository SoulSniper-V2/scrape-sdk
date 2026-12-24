import { Special_Gothic, Spline_Sans_Mono } from "next/font/google";

const sans = Special_Gothic({ subsets: ["latin"], variable: "--font-sans", adjustFontFallback: false });
const mono = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const fontVariables = `${sans.variable} ${mono.variable}`;
