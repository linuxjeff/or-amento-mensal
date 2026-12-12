import "./globals.css";

export const metadata = {
  title: "Orçamento Mensal",
  description: "Aplicativo web para controle de orçamento mensal com Next.js e SQLite",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
