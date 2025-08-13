import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowRight,
  Check,
  Zap,
  Sparkles,
  ChevronRight
} from 'lucide-react'

function Landing(): JSX.Element {
  const [scrolled, setScrolled] = useState<boolean>(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const features = [
    "AI-powered invoice extraction",
    "Real-time Google Sheets sync",
    "99% accuracy guarantee",
    "Zero manual data entry",
    "Enterprise-grade security",
    "14-day free trial"
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'nav-blur shadow-sm' : 'bg-transparent'
      }`}>
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-semibold tracking-tight">Sift</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Link to="/login" className="btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary">
                Start free trial
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        {/* Subtle gradient background */}
        <div className="absolute inset-0 bg-gradient-to-b from-gray-50/50 to-white pointer-events-none" />
        
        <div className="relative max-w-4xl mx-auto">
          <div className="text-center animate-fade-in">
            {/* Badge */}
            <div className="inline-flex items-center space-x-2 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-full text-xs font-medium text-gray-600 mb-8">
              <Zap className="w-3 h-3" />
              <span>Powered by Sift AI</span>
            </div>
            
            {/* Heading */}
            <h1 className="text-5xl md:text-6xl font-semibold tracking-tight text-gray-900 mb-6 leading-tight">
              Invoice processing
              <span className="block text-gray-400">on autopilot</span>
            </h1>
            
            {/* Subheading */}
            <p className="text-lg text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
              Forward your invoices. We extract the data. 
              Your spreadsheets update automatically. That's it.
            </p>
            
            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mb-12">
              <Link to="/register" className="btn-primary px-6 py-2.5 text-base inline-flex items-center group">
                Start free trial
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </Link>
              <button className="btn-ghost text-base">
                See it in action
              </button>
            </div>

            {/* Trust indicators */}
            <div className="flex items-center justify-center space-x-6 text-xs text-gray-500">
              <span className="flex items-center">
                <Check className="w-3 h-3 mr-1.5 text-gray-400" />
                No credit card
              </span>
              <span className="flex items-center">
                <Check className="w-3 h-3 mr-1.5 text-gray-400" />
                5 min setup
              </span>
              <span className="flex items-center">
                <Check className="w-3 h-3 mr-1.5 text-gray-400" />
                Cancel anytime
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Demo Section */}
      <section className="px-6 pb-20">
        <div className="max-w-6xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden border border-gray-200 shadow-2xl bg-gradient-to-b from-gray-50 to-white">
            {/* Browser Chrome */}
            <div className="flex items-center space-x-2 px-4 py-3 border-b border-gray-200 bg-white">
              <div className="flex space-x-1.5">
                <div className="w-3 h-3 rounded-full bg-red-400"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                <div className="w-3 h-3 rounded-full bg-green-400"></div>
              </div>
              <div className="flex-1 flex justify-center">
                <div className="px-4 py-1 bg-gray-50 rounded-md text-xs text-gray-500">
                  app.sift.ai/dashboard
                </div>
              </div>
            </div>
            
            {/* Dashboard Preview */}
            <div className="p-8">
              <div className="grid grid-cols-4 gap-4 mb-6">
                {['248 Processed', '95% Accuracy', '$45.2k Total', '< 30s Average'].map((stat, i) => (
                  <div key={i} className="bg-white border border-gray-100 rounded-xl p-4">
                    <div className="text-2xl font-semibold text-gray-900">{stat.split(' ')[0]}</div>
                    <div className="text-xs text-gray-500 mt-1">{stat.split(' ').slice(1).join(' ')}</div>
                  </div>
                ))}
              </div>
              
              {/* Email list preview */}
              <div className="space-y-3">
                {[
                  { vendor: 'Stripe', amount: '$2,400', status: 'completed', time: '2 min ago' },
                  { vendor: 'AWS', amount: '$1,847', status: 'processing', time: '5 min ago' },
                  { vendor: 'Figma', amount: '$45', status: 'completed', time: '12 min ago' },
                ].map((item, i) => (
                  <div key={i} className="bg-white border border-gray-100 rounded-lg p-4 flex items-center justify-between group hover:shadow-md transition-all">
                    <div className="flex items-center space-x-4">
                      <div className={`w-2 h-2 rounded-full ${
                        item.status === 'completed' ? 'bg-green-400' : 'bg-blue-400 animate-pulse'
                      }`} />
                      <div>
                        <div className="font-medium text-gray-900">{item.vendor}</div>
                        <div className="text-sm text-gray-500">{item.amount}</div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                        item.status === 'completed' 
                          ? 'bg-green-50 text-green-700 border border-green-100' 
                          : 'bg-blue-50 text-blue-700 border border-blue-100'
                      }`}>
                        {item.status}
                      </span>
                      <span className="text-xs text-gray-400">{item.time}</span>
                      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="px-6 py-20 bg-gray-50/50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-semibold tracking-tight text-gray-900 mb-4">
              Everything you need
            </h2>
            <p className="text-gray-600">
              Powerful features, elegantly simple
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-10">
            {features.map((feature, i) => (
              <div key={i} className="flex items-start space-x-3 group">
                <div className="flex-shrink-0 w-5 h-5 rounded-full bg-gray-900 flex items-center justify-center mt-0.5">
                  <Check className="w-3 h-3 text-white" />
                </div>
                <span className="text-gray-700 group-hover:text-gray-900 transition-colors">
                  {feature}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-6 py-20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-semibold tracking-tight text-gray-900 mb-4">
              How it works
            </h2>
            <p className="text-gray-600">
              Three steps to invoice automation
            </p>
          </div>

          <div className="space-y-12">
            {[
              {
                step: '01',
                title: 'Forward invoices',
                description: 'Send invoices to your unique @sift.ai address. PDFs, images, or email bodies.',
              },
              {
                step: '02',
                title: 'AI extracts data',
                description: 'Sift AI identifies vendors, amounts, dates, line items, and categories instantly.',
              },
              {
                step: '03',
                title: 'Sheets update',
                description: 'Data flows directly to your Google Sheets. Organized, searchable, exportable.',
              },
            ].map((item, i) => (
              <div key={i} className="flex items-start space-x-6 group">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center text-sm font-medium text-gray-400 group-hover:bg-gray-900 group-hover:text-white group-hover:border-gray-900 transition-all">
                  {item.step}
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900 mb-1">{item.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonial */}
      <section className="px-6 py-20 bg-gray-50/50">
        <div className="max-w-3xl mx-auto text-center">
          <div className="mb-8">
            <div className="flex justify-center space-x-1 mb-6">
              {[...Array(5)].map((_, i) => (
                <svg key={i} className="w-5 h-5 text-gray-900" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <blockquote className="text-2xl font-medium text-gray-900 mb-6 leading-relaxed">
              "We went from 20 hours of manual entry per week to zero. 
              Sift paid for itself in the first 3 days."
            </blockquote>
            <div className="flex items-center justify-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-gray-200"></div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900">Sarah Chen</div>
                <div className="text-xs text-gray-500">CFO, TechStart</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-20">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-gray-900 mb-4">
            Ready to automate?
          </h2>
          <p className="text-gray-600 mb-8">
            Join 500+ companies saving 20+ hours per week
          </p>
          <Link to="/register" className="btn-primary px-8 py-3 text-base inline-flex items-center group">
            Start your free trial
            <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-12 border-t border-gray-100">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <div className="flex items-center space-x-2">
              <div className="w-6 h-6 bg-gray-900 rounded-md flex items-center justify-center">
                <Sparkles className="w-3 h-3 text-white" />
              </div>
              <span className="text-sm font-medium">Sift</span>
            </div>
            
            <div className="flex items-center space-x-6 text-sm text-gray-500">
              <a href="#" className="hover:text-gray-900 transition-colors">Privacy</a>
              <a href="#" className="hover:text-gray-900 transition-colors">Terms</a>
              <a href="#" className="hover:text-gray-900 transition-colors">Security</a>
              <span>© 2024</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing