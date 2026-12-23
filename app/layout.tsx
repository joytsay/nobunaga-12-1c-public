import "./globals.css"
export const viewport={width:"device-width",initialScale:1,viewportFit:"cover"}
export const metadata={title:"《信長之野望》12.1c",description:"以織田信長出陣，與盟友一同攻下敵方本陣。"}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-Hant"><body>{children}</body></html>}
