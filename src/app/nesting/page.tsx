import { redirect } from 'next/navigation';

// The Nesting Work page was removed: new cutting is created from Cutting Work.
export default function NestingPage() {
  redirect('/nesting/cutting');
}
