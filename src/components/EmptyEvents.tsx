import { EventNotifyForm } from "./EventNotifyForm";

export function EmptyEvents({ showSignup = true }: { showSignup?: boolean }) {
  return (
    <div className="border border-white/10 bg-[#121212] p-5 sm:p-8">
      <h2 className="text-3xl font-extrabold leading-tight md:text-4xl">THE NEXT EXPERIENCE IS LOADING.</h2>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/75 md:text-base">
        Our next event is in the works. Stay connected for official announcements, exclusive access and upcoming experiences.
      </p>
      {showSignup ? <EventNotifyForm /> : null}
    </div>
  );
}
