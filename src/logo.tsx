/**
 * "Food Hunt", drawn as one rounded stroke. The two o's are the idea: a plate, then the same plate as a map pin.
 */
export function Logo() {
  return (
    <svg className="logo" viewBox="3 3 358 74" role="img" aria-label="Newton Food Hunt">
      <g fill="none" stroke="currentColor" strokeWidth="10.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M28 9H9v46M9 32h16" />
        <circle cx="149" cy="40" r="15.5" /><path d="M164.5 9v46" />
        <path d="M193 9v46M224 9v46M193 32h31" />
        <path d="M244 25v15.500a14.5 14.5 0 0 0 29 0V25M273 25v30" />
        <path d="M293 25v30M293 39.500a14.5 14.5 0 0 1 29 0V55" />
      </g>
      <path d="M347 12.500V55M338 25h17" fill="none" stroke="currentColor" strokeWidth="10.5" strokeLinecap="round" />
      <g className="logo-oo">
        <circle cx="58" cy="40" r="15.5" fill="none" stroke="currentColor" strokeWidth="10.5" /><circle cx="58" cy="40" r="4.5" fill="currentColor" />
        <path className="logo-pin" fillRule="evenodd" fill="currentColor" d="M103.5 19.250a20.75 20.75 0 0 0-17.6 31.700l14.2 23a4 4 0 0 0 6.8 0l14.2-23a20.75 20.75 0 0 0-17.6-31.700Zm0 10.500a10.25 10.25 0 1 1 0 20.5 10.25 10.25 0 0 1 0-20.500Z" />
      </g>
    </svg>
  )
}
