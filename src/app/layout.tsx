import "@fontsource-variable/inter";
import "chessground/assets/chessground.cburnett.css";
import "./style.css";
export const metadata = { title: "Knightline • Chess analysis" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer>
          <a
            href="https://github.com/saraffa13/chess"
            target="_blank"
            rel="noopener noreferrer"
          >
            Developed by <strong>saraffa13</strong>
          </a>
        </footer>
      </body>
    </html>
  );
}
