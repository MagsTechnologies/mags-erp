export default function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="text-center py-16 px-6">
      {Icon && <Icon size={48} className="text-g200 mx-auto mb-3" />}
      {title && <div className="text-base font-semibold text-p900 mb-1">{title}</div>}
      {message && <div className="text-sm text-g400 mb-4 max-w-md mx-auto">{message}</div>}
      {action}
    </div>
  )
}
