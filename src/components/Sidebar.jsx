import { NavLink } from 'react-router-dom'

const links = [
    { path: '/', label: '🏠 Dashboard' },
    { path: '/subjects', label: '📚 Subjects' },
    { path: '/ai', label: '🤖 AI Assistant' },
    { path: '/notes', label: '📝 Notes' },
    { path: '/performance', label: '📊 Performance' },
]

export default function Sidebar() {
    return (
        <div className="w-56 min-h-screen bg-gray-900 p-4 flex flex-col gap-2">
            <h1 className="text-white text-xl font-bold mb-6">AcadOS</h1>
            {links.map(link => (
                <NavLink
                    key={link.path}
                    to={link.path}
                    end={link.path === '/'}
                    className={({ isActive }) =>
                        `px-4 py-2 rounded-lg text-sm transition-all ${isActive
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                        }`
                    }
                >
                    {link.label}
                </NavLink>
            ))}
        </div>
    )
}