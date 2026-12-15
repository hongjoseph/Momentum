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
// Set only validated appearance values before the initial HTML is painted.
const appearanceBoot=`try{var a=JSON.parse(localStorage.getItem("momentum-appearance")||"null");if(a&&["default","field","pit","orbit","ledger","moss","play"].includes(a.theme)&&["light","dark"].includes(a.mode)){document.documentElement.dataset.theme=a.theme;document.documentElement.dataset.mode=a.mode}}catch(e){}`;
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:appearanceBoot}}/><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials"/></head><body>{children}</body></html>}
