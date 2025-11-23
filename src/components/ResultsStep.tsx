'use client'

import { motion } from 'framer-motion'
import { useState, useEffect } from 'react'
import { QuizResult, UserSubmission } from '@/types/quiz'
import { archetypeDescriptions } from '@/utils/scoring'
import { useForm } from 'react-hook-form'
import { Mail } from 'lucide-react'
import { questions } from '@/data/questions'

interface ResultsStepProps {
  result: QuizResult
  onRestart: () => void
}

interface FormData {
  email: string
  consent: boolean
}

export default function ResultsStep({ result, onRestart }: ResultsStepProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    defaultValues: {
      consent: true
    }
  })

  // Scroll to top when component mounts
  useEffect(() => {
    setTimeout(() => {
      window.scrollTo(0, 0)
    }, 0)
  }, [])

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true)

    try {
      // Submit to ActiveCampaign via API
      const submission: UserSubmission = {
        name: '', // No longer collecting name upfront
        email: data.email,
        result: result,
        timestamp: new Date().toISOString()
      }

      const response = await fetch('/api/submit-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submission)
      })

      if (!response.ok) {
        console.error('Failed to submit to ActiveCampaign:', await response.text())
        // Continue anyway to show results
      } else {
        console.log('Successfully submitted to ActiveCampaign')
      }

      // Encode the quiz result data to pass via URL
      const resultData = encodeURIComponent(JSON.stringify({
        email: data.email,
        primary: result.primary,
        secondary: result.secondary,
        tertiary: result.tertiary,
        description: result.description,
        timestamp: new Date().toISOString()
      }))

      // Redirect to style profile page with results
      window.location.href = `/style-profile?data=${resultData}`
    } catch (error) {
      console.error('Error submitting quiz:', error)
      // Fallback: still redirect without full data
      const params = new URLSearchParams()
      params.append('primary', result.primary)
      if (result.secondary) params.append('secondary', result.secondary)
      if (result.tertiary) params.append('tertiary', result.tertiary)
      window.location.href = `/style-profile?${params.toString()}`
    } finally {
      setIsSubmitting(false)
    }
  }

  const getPrimaryDescription = () => {
    return archetypeDescriptions[result.primary]
  }

  const getSecondaryDescription = () => {
    if (!result.secondary) return ''

    const descriptions = {
      natural: "You value comfort and authenticity in your choices.",
      classic: "You appreciate structure and timeless elegance.",
      bold: "You're drawn to making confident style statements.",
      creative: "You enjoy experimenting with unique combinations.",
      rebellious: "You like to challenge conventional style rules.",
      romantic: "You gravitate toward soft, graceful elements."
    }

    return descriptions[result.secondary]
  }

  // Get archetype images from questions data
  const getArchetypeImage = (archetype: string) => {
    const vibesQuestion = questions.find(q => q.id === 'vibes')
    const option = vibesQuestion?.options.find(opt => opt.archetype === archetype)
    return option ? { url: option.imageUrl, alt: option.imageAlt || option.text } : null
  }

  return (
    <motion.div
      className="bg-gradient-to-br from-accent-50 to-primary-50 py-6 md:py-12 px-4 md:px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="max-w-4xl mx-auto">
        {/* Results Header */}
        <motion.div
          className="text-center mb-8 md:mb-12"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="text-xl md:text-3xl font-bold text-primary-900 mb-3 md:mb-4">
            Congratulations! Your signature style is:
          </h1>
          <motion.div
            className="relative inline-block"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            {/* Glow effect background */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-accent-400/20 via-accent-500/30 to-accent-400/20 blur-xl rounded-full"
              animate={{
                opacity: [0.5, 0.8, 0.5],
                scale: [1, 1.05, 1],
              }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />
            {/* Shimmer effect */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              animate={{
                x: ['-200%', '200%'],
              }}
              transition={{
                duration: 2,
                delay: 0.5,
                ease: "easeInOut"
              }}
            />
            {/* Text content */}
            <div className="relative text-xl md:text-3xl text-accent-600 font-semibold mb-4 md:mb-6 px-6">
              {result.description}
            </div>
          </motion.div>

          {/* Archetype Images - Subtle visual representation */}
          <motion.div
            className="flex justify-center items-center gap-3 md:gap-4 mt-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
          >
            {[
              { archetype: result.primary, label: 'Primary' },
              result.secondary && { archetype: result.secondary, label: 'Secondary' },
              result.tertiary && { archetype: result.tertiary, label: 'Tertiary' }
            ].filter(Boolean).map((item, index) => {
              const image = getArchetypeImage(item!.archetype)
              if (!image) return null

              return (
                <motion.div
                  key={item!.archetype}
                  className="relative group"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6 + index * 0.1, duration: 0.4 }}
                >
                  <div className={`rounded-full overflow-hidden border-3 ${
                    index === 0 ? 'border-accent-500 w-20 h-20 md:w-24 md:h-24' :
                    'border-accent-300 w-16 h-16 md:w-20 md:h-20'
                  } shadow-lg`}>
                    <img
                      src={image.url}
                      alt={image.alt}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-xs font-medium text-primary-700 capitalize">
                      {item!.archetype}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </motion.div>
        </motion.div>

        {/* Email Capture Form - MOVED UP AS HERO */}
        <motion.div
          className="bg-white rounded-2xl p-6 md:p-10 shadow-2xl max-w-2xl mx-auto mb-8 md:mb-12 border-2 border-accent-100"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
        >
          <div className="text-center mb-6">
            <h2 className="text-2xl md:text-3xl font-bold text-primary-900 mb-3">
              Get Your Custom Style Recommendations
            </h2>
            <p className="text-primary-700 text-base md:text-lg">
              Unlock your personalised style playbook with outfit ideas, shopping tips, and color guidance.
            </p>
          </div>

          {/* Locked Content Preview */}
          <motion.div
            className="relative bg-gradient-to-br from-primary-50 to-accent-50 rounded-xl p-6 mb-6 overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            {/* Shimmer effect across locked content */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent z-5"
              animate={{
                x: ['-100%', '200%'],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                repeatDelay: 2,
                ease: "easeInOut"
              }}
            />
            <div className="absolute inset-0 backdrop-blur-sm bg-white/40 flex items-center justify-center z-10">
              <div className="text-center">
                {/* Floating lock icon */}
                <motion.div
                  className="w-16 h-16 bg-accent-500 rounded-full flex items-center justify-center mx-auto mb-3"
                  animate={{
                    y: [0, -8, 0],
                  }}
                  transition={{
                    duration: 2.5,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                >
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </motion.div>
                <p className="font-semibold text-primary-900">Enter your email to unlock</p>
              </div>
            </div>
            {/* Blurred preview content */}
            <div className="opacity-30 space-y-3">
              <div className="h-4 bg-primary-300 rounded w-3/4"></div>
              <div className="h-4 bg-primary-300 rounded w-full"></div>
              <div className="h-4 bg-primary-300 rounded w-2/3"></div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="h-24 bg-accent-300 rounded"></div>
                <div className="h-24 bg-accent-300 rounded"></div>
              </div>
            </div>
          </motion.div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-primary-900 mb-2">
                <Mail className="inline w-4 h-4 mr-2" />
                Email
              </label>
              <input
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email address'
                  }
                })}
                type="email"
                className="w-full px-4 py-3 rounded-lg border-2 border-primary-300 focus:ring-2 focus:ring-accent-500 focus:border-accent-500 text-base transition-all"
                placeholder="your.email@example.com"
              />
              {errors.email && (
                <p className="text-red-600 text-sm mt-1">{errors.email.message}</p>
              )}
            </div>

            <div className="flex items-start space-x-3">
              <input
                {...register('consent', {
                  required: 'Please accept to continue'
                })}
                type="checkbox"
                id="consent"
                className="mt-1 w-5 h-5 rounded border-primary-300 text-accent-600 focus:ring-accent-500 cursor-pointer"
              />
              <label htmlFor="consent" className="text-sm text-primary-700 leading-relaxed cursor-pointer">
                Yes! Send me my style profile and occasional style tips
              </label>
            </div>
            {errors.consent && (
              <p className="text-red-600 text-sm mt-1">{errors.consent.message}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full btn-primary text-lg py-4 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Sending...</span>
                </div>
              ) : (
                'Get My Custom Style Recommendations'
              )}
            </button>
          </form>
        </motion.div>

        {/* Benefits List - What You'll Discover */}
        <motion.div
          className="max-w-2xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.5 }}
        >
          <h3 className="text-xl md:text-2xl font-bold text-primary-900 text-center mb-6">
            Here's what you'll discover:
          </h3>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              'Complete style personality breakdown',
              'Your personalized color palette',
              'Outfit combination ideas',
              'Shopping recommendations',
              'Style do\'s and don\'ts',
              'Tips to embrace your authentic style',
            ].map((benefit, index) => (
              <motion.div
                key={index}
                className="flex items-start space-x-3 bg-white rounded-lg p-4 shadow-sm"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.9 + index * 0.1 }}
              >
                <div className="w-2 h-2 bg-accent-500 rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-primary-700 font-medium">{benefit}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}