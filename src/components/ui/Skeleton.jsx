export default function Skeleton({ className = '', count = 1 }) {
  if (count === 1) {
    return <div className={`animate-pulse bg-g100 rounded ${className}`} />
  }
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`animate-pulse bg-g100 rounded ${className}`} />
      ))}
    </div>
  )
}
