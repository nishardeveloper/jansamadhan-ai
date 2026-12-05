import { Link } from "react-router-dom";
import { Button } from "../components/ui";

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <h1 className="font-display text-3xl font-semibold text-ink">Page not found</h1>
      <p className="text-sm text-slatewick">The page you're looking for doesn't exist.</p>
      <Link to="/"><Button>Go home</Button></Link>
    </div>
  );
}
