import type { ReactElement, ReactNode } from "react";
import "@drawerhq/docent-theme/theme.css";
import "../app.css";
import { Providers } from "./providers";

export const metadata = { title: "Slips" };

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
