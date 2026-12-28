import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "OrderSystem",
  description: "Crie pedidos e acompanhe o status em tempo real.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh flex-col antialiased">
        <header className="border-b">
          <nav
            aria-label="Principal"
            className="mx-auto flex h-14 w-full max-w-3xl items-center px-4"
          >
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-md px-2 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Novo pedido
            </Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
