import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./themes.css";
export const metadata: Metadata = {
 title:"Momentum — Your productivity",
 description:"Track time, build consistency and see your progress.",
 icons:{icon:[{url:"/favicon.svg",type:"image/svg+xml"},{url:"/icons/momentum-192.png",sizes:"192x192",type:"image/png"}],apple:"/icons/momentum-192.png"},
 appleWebApp:{capable:true,title:"Momentum",statusBarStyle:"default"}
};
export const viewport: Viewport={themeColor:"#152d2e",width:"device-width",initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials"/></head><body>{children}</body></html>}
