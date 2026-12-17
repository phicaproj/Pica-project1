'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useTheme } from '@/components/ThemeContext'
import PasswordStrength, {
	PasswordMatchHint,
	isPasswordValid,
} from '@/components/ui/PasswordStrength'
import { setLastSessionId, setSession } from '@/lib/authClient'
import { API_BASE_URL as API_BASE } from '@/lib/api/config'
import {
	Clock,
	CheckSquare,
	FileText,
	Lock,
	MapPin,
	ChevronDown,
	ArrowLeft,
	ArrowRight,
	CheckCircle,
	Loader,
	BarChart2,
} from 'lucide-react'

const OPTIONS_LABELS = ['A', 'B', 'C', 'D']
const PREPARING_MESSAGES = [
	'Securing your session',
	'Selecting your question set',
	'Calibrating your assessment',
	'Almost ready',
]
const INDUSTRIES = [
	'Technology & SaaS',
	'Retail & E-commerce',
	'Healthcare',
	'Finance & Banking',
	'Agriculture',
	'Manufacturing',
	'Logistics',
	'Education',
	'Real Estate',
	'Other',
]

// ─── Types ───────────────────────────────────────────────────────────────────
interface QuestionOption {
	id: string
	optionLabel: string
	optionText: string
	displayOrder: number
}

interface Question {
	id: string
	questionCode: string
	questionText: string
	displayOrder: number
	options: QuestionOption[]
}

interface Pillar {
	id: string
	code: string
	name: string
	description: string | null
	displayOrder: number
	questions: Question[]
}

interface ProfileData {
	leadEmail: string
	phone: string
	password: string
	confirmPassword: string
	staffSize: string
	businessName: string
	industry: string
	location: string
	operatingYears: string
}

type Step = 'intro' | 'profile' | 'preparing' | 'questions' | 'processing'
type BusinessSize = 'SMALL' | 'MEDIUM'

// Password visibility toggle icons (stable identities to avoid remounting per keystroke).
const EyeIcon = () => (
	<svg
		xmlns='http://www.w3.org/2000/svg'
		className='w-5 h-5'
		fill='none'
		viewBox='0 0 24 24'
		stroke='currentColor'
		strokeWidth={1.5}>
		<path
			strokeLinecap='round'
			strokeLinejoin='round'
			d='M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z'
		/>
		<path
			strokeLinecap='round'
			strokeLinejoin='round'
			d='M15 12a3 3 0 11-6 0 3 3 0 016 0z'
		/>
	</svg>
)

const EyeOffIcon = () => (
	<svg
		xmlns='http://www.w3.org/2000/svg'
		className='w-5 h-5'
		fill='none'
		viewBox='0 0 24 24'
		stroke='currentColor'
		strokeWidth={1.5}>
		<path
			strokeLinecap='round'
			strokeLinejoin='round'
			d='M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88'
		/>
	</svg>
)

// ─── Step 1: Intro ─────────────────────────────────────────────────────────────
function IntroStep({ dark, onStart }: { dark: boolean; onStart: () => void }) {
	const d = dark
	return (
		<div
			className={`min-h-screen flex flex-col items-center justify-center relative px-4 sm:px-6 md:px-8 ${d ? 'bg-black' : 'bg-gray-50'}`}
		>
			{/* Back-to-home in the corner — same intent as on QuestionStep,
			    placed where users instinctively look for an escape. */}
			<Link
				href='/'
				className={`absolute top-4 left-4 sm:top-6 sm:left-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest transition ${d ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}`}
			>
				<ArrowLeft className='w-3.5 h-3.5' /> Back to home
			</Link>
			<div
				className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-8 ${d ? 'bg-[#1a2235]' : 'bg-gray-200'}`}
				style={{
					boxShadow: d ? '0 0 40px rgba(249,115,22,0.2)' : 'none',
				}}
			>
				<BarChart2 className='w-7 h-7 text-[#f97316]' />
			</div>

			<h1
				className={`text-2xl md:text-4xl font-extrabold text-center mb-4 ${d ? 'text-white' : 'text-gray-900'}`}
			>
				Let&apos;s Understand Your Business
			</h1>
			<p
				className={`text-base text-center mb-12 max-w-md ${d ? 'text-gray-400' : 'text-gray-600'}`}
			>
				This quick assessment will help identify strengths, risks, and
				opportunities across your business.
			</p>

			<div className='grid grid-cols-1 md:grid-cols-3 gap-4 mb-12 w-full max-w-2xl'>
				{[
					{
						icon: <Clock className={`w-4 h-4 ${d ? 'text-[#00ffaa]' : 'text-teal-700'}`} />,
						label: 'DURATION',
						value: 'Takes 5-10 minutes',
					},
					{
						icon: (
							<CheckSquare className={`w-4 h-4 ${d ? 'text-[#00ffaa]' : 'text-teal-700'}`} />
						),
						label: 'PREREQUISITES',
						value: 'No prior preparation needed',
					},
					{
						icon: <FileText className={`w-4 h-4 ${d ? 'text-[#00ffaa]' : 'text-teal-700'}`} />,
						label: 'OUTPUT',
						value: "You'll receive a summary at the end",
					},
				].map(({ icon, label, value }) => (
					<div
						key={label}
						className={`rounded-2xl p-5 border ${d ? 'bg-[#161b22] border-white/10' : 'bg-white border-gray-200 shadow-sm'}`}
					>
						<div className='flex items-center gap-2 mb-3'>
							{icon}
							<span
								className={`text-xs font-bold uppercase tracking-widest ${d ? 'text-gray-400' : 'text-gray-500'}`}
							>
								{label}
							</span>
						</div>
						<p
							className={`text-sm font-medium ${d ? 'text-white' : 'text-gray-900'}`}
						>
							{value}
						</p>
					</div>
				))}
			</div>

			<button
				onClick={onStart}
				className='px-4 sm:px-6 md:px-12 py-4 rounded-xl bg-[#f97316] hover:bg-[#ea6c0a] text-gray-900 text-base font-bold transition mb-4'
			>
				Start Assessment
			</button>
			<div
				className={`flex items-center gap-2 text-xs ${d ? 'text-gray-500' : 'text-gray-400'}`}
			>
				<Lock className='w-3 h-3' />
				Your responses are confidential and secure.
			</div>
		</div>
	)
}

// ─── Step 2: Business Profile ──────────────────────────────────────────────────
function ProfileStep({
	dark,
	profile,
	setProfile,
	onContinue,
	onBack,
	loading,
	error,
	showRecovery,
	submitAttempted,
}: {
	dark: boolean
	profile: ProfileData
	setProfile: (p: ProfileData | ((prev: ProfileData) => ProfileData)) => void
	onContinue: () => void
	onBack: () => void
	loading: boolean
	error: string | null
	showRecovery: boolean
	submitAttempted: boolean
}) {
	const d = dark
	const [showPassword, setShowPassword] = useState(false)
	const [showConfirmPassword, setShowConfirmPassword] = useState(false)
	const [passwordTouched, setPasswordTouched] = useState(false)
	const [industryOpen, setIndustryOpen] = useState(false)
	// countriesnow.space's /countries/states endpoint returns real state /
	// province arrays per country (the previous /countries endpoint returned
	// city lists under a `cities` key — that's why the State picker was
	// listing cities). Mirror the Business Info page (dashboard/settings) so
	// the two flows surface the same data.
	const [countriesData, setCountriesData] = useState<
		{ name: string; states: { name: string }[] }[]
	>([])
	const [apiFailed, setApiFailed] = useState(false)
	const [loadingCountries, setLoadingCountries] = useState(true)
	const [selectedCountry, setSelectedCountry] = useState('')
	const [selectedState, setSelectedState] = useState('')

	useEffect(() => {
		const controller = new AbortController()
		const timeout = setTimeout(() => controller.abort(), 8000)

		fetch('https://countriesnow.space/api/v0.1/countries/states', {
			signal: controller.signal,
		})
			.then((res) => res.json())
			.then((data) => {
				if (data && !data.error && Array.isArray(data.data) && data.data.length > 0) {
					const sorted = [...data.data].sort(
						(a: { name: string }, b: { name: string }) =>
							a.name.localeCompare(b.name)
					)
					setCountriesData(sorted)
					setApiFailed(false)
				} else {
					setApiFailed(true)
				}
			})
			.catch((err) => {
				console.error('Failed to load countries', err)
				setApiFailed(true)
			})
			.finally(() => {
				clearTimeout(timeout)
				setLoadingCountries(false)
			})

		return () => {
			clearTimeout(timeout)
			controller.abort()
		}
	}, [])

	useEffect(() => {
		if (selectedCountry && selectedState) {
			setProfile((prev: ProfileData) => ({ ...prev, location: `${selectedState}, ${selectedCountry}` }))
		}
	}, [selectedCountry, selectedState])

	const selectedStates =
		countriesData.find((c) => c.name === selectedCountry)?.states || []
	const useLocationTextFallback =
		apiFailed || (!loadingCountries && countriesData.length === 0)
	const useStateTextFallback =
		useLocationTextFallback ||
		(!!selectedCountry && selectedStates.length === 0)

	const update = (field: keyof ProfileData, value: string) => {
		setProfile({ ...profile, [field]: value })
	}

	return (
		<div
			className={`min-h-screen flex flex-col items-center justify-start md:justify-center px-4 sm:px-6 md:px-8 pt-6 pb-8 md:py-12 ${d ? 'bg-black' : 'bg-gray-50'}`}
		>
			<h1
				className={`text-2xl sm:text-3xl md:text-5xl font-extrabold text-center mb-2 md:mb-4 ${d ? 'text-white' : 'text-gray-900'}`}
			>
				Tell Us About Your
				<br />
				Business
			</h1>
			<p
				className={`text-sm sm:text-base text-center mb-4 md:mb-12 max-w-lg ${d ? 'text-gray-400' : 'text-gray-600'}`}
			>
				Help our intelligence systems categorize your operation for a
				personalized assessment journey.
			</p>

			{/* z-0 anchors a stacking context on the card so dropdowns inside
			    (z-30 wrapper + z-50 panel) layer above sibling form rows
			    instead of getting overlapped by later DOM siblings on mobile. */}
			<div
				className={`w-full max-w-2xl rounded-3xl p-4 sm:p-6 md:p-8 border relative z-0 ${d ? 'bg-[#161b22] border-white/10' : 'bg-white border-gray-200 shadow-lg'}`}
			>
				{/* Smart Classification badge — hidden on mobile because it
				    overlaps the headline at narrow widths. Reappears at sm+. */}
				<div className={`hidden sm:block absolute top-6 right-6 ${d ? 'bg-[#1e2d1e]' : 'bg-teal-50'} border ${d ? 'border-[#00ffaa]/30' : 'border-teal-300'} rounded-xl px-3 py-2 text-xs z-10`}>
					<p className={`${d ? 'text-[#00ffaa]' : 'text-teal-700'} font-bold uppercase tracking-wider text-[10px] flex items-center gap-1 mb-0`}>
						✦ Smart Classification
					</p>
				</div>

				{/* Row 1 (Business Name + Industry). When Industry dropdown is
				    open, lift this row's stacking context so the absolute panel
				    isn't clipped by Email/Staff/Years rows below it. */}
				<div className={`grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6 ${industryOpen ? 'relative z-40' : ''}`}>
					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Business Name
						</label>
						<input
							type='text'
							placeholder='e.g. PICA Systems'
							value={profile.businessName}
							onChange={(e) =>
								update('businessName', e.target.value)
							}
							className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-600 focus:border-[#00ffaa]/50' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-teal-400'}`}
						/>
					</div>

					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Industry
						</label>
						{/* When open, raise this wrapper above sibling form rows so
						    the absolute z-50 panel below it isn't visually clipped
						    by inputs lower in the DOM that paint after it. */}
						<div className={`relative ${industryOpen ? 'z-30' : ''}`}>
							<button
								onClick={() => setIndustryOpen(!industryOpen)}
								className={`w-full px-4 py-3 rounded-xl border text-sm flex items-center justify-between transition ${d ? 'bg-[#0d1117] border-white/10 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
							>
								{profile.industry || 'Select industry'}
								<ChevronDown className='w-4 h-4 text-gray-400' />
							</button>
							{industryOpen && (
								<div
									className={`absolute top-full left-0 right-0 mt-1 rounded-xl border z-50 overflow-hidden ${d ? 'bg-[#1a2235] border-white/10' : 'bg-white border-gray-200 shadow-lg'}`}
								>
									{INDUSTRIES.map((ind) => (
										<button
											key={ind}
											onClick={() => {
												update('industry', ind)
												setIndustryOpen(false)
											}}
											className={`w-full text-left px-4 py-2.5 text-sm transition ${d ? 'text-gray-300 hover:bg-white/5' : 'text-gray-700 hover:bg-gray-50'}`}
										>
											{ind}
										</button>
									))}
								</div>
							)}
						</div>
					</div>
				</div>

				<div className='grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6'>
					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Email Address
						</label>
						<input
							type='email'
							placeholder='you@company.com'
							value={profile.leadEmail}
							onChange={(e) =>
								update('leadEmail', e.target.value)
							}
							className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-600 focus:border-[#00ffaa]/50' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-teal-400'}`}
						/>
					</div>
					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Phone Number
						</label>
						<input
							type='tel'
							placeholder='+1234567890'
							value={profile.phone}
							onChange={(e) =>
								update('phone', e.target.value.replace(/[^\d+]/g, ''))
							}
							className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-600 focus:border-[#00ffaa]/50' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-teal-400'}`}
						/>
					</div>
				</div>

				{/* Account Password Section — clearly framed so Free Scan visitors
					understand why they are setting a password, with symmetric 2-col
					inputs and a static-height checklist below (zero layout shift). */}
				<div
					className={`mb-4 md:mb-6 rounded-2xl border p-4 sm:p-5 ${
						d
							? 'border-white/10 bg-[#0d1117]/60'
							: 'border-gray-200 bg-gray-50/70'
					}`}
				>
					<div className='mb-3'>
						<p
							className={`text-xs font-bold uppercase tracking-widest ${
								d ? 'text-teal-400' : 'text-teal-700'
							}`}
						>
							Create Account Password
						</p>
						<p
							className={`mt-0.5 text-xs ${
								d ? 'text-gray-400' : 'text-gray-600'
							}`}
						>
							Saves your free scan report so you can view it anytime on your dashboard.
						</p>
					</div>

					<div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
						<div>
							<label
								htmlFor='freescan-password'
								className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
							>
								Create Password
							</label>
							<div className='relative'>
								<input
									id='freescan-password'
									type={showPassword ? 'text' : 'password'}
									autoComplete='new-password'
									placeholder='Create a password'
									value={profile.password}
									onChange={(e) => update('password', e.target.value)}
									onBlur={() => setPasswordTouched(true)}
									className={`w-full pr-12 px-4 py-3 rounded-xl border text-sm outline-none transition ${
										(submitAttempted || (passwordTouched && profile.password.length > 0)) &&
										!isPasswordValid(profile.password)
											? 'border-rose-500 focus:border-rose-500'
											: d
												? 'border-white/10 focus:border-[#00ffaa]/50'
												: 'border-gray-200 focus:border-teal-400'
									} ${d ? 'bg-[#0d1117] text-white placeholder-gray-600' : 'bg-white text-gray-900 placeholder-gray-400'}`}
								/>
								<button
									type='button'
									onMouseDown={(e) => e.preventDefault()}
									onClick={() => setShowPassword(!showPassword)}
									className='absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
									aria-label='Toggle password visibility'
								>
									{showPassword ? <EyeOffIcon /> : <EyeIcon />}
								</button>
							</div>
						</div>

						<div>
							<label
								htmlFor='freescan-confirm-password'
								className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
							>
								Confirm Password
							</label>
							<div className='relative'>
								<input
									id='freescan-confirm-password'
									type={showConfirmPassword ? 'text' : 'password'}
									autoComplete='new-password'
									placeholder='Re-enter your password'
									value={profile.confirmPassword}
									onChange={(e) => update('confirmPassword', e.target.value)}
									className={`w-full pr-12 px-4 py-3 rounded-xl border text-sm outline-none transition ${
										profile.confirmPassword.length > 0 &&
										profile.password !== profile.confirmPassword
											? 'border-rose-500 focus:border-rose-500'
											: d
												? 'border-white/10 focus:border-[#00ffaa]/50'
												: 'border-gray-200 focus:border-teal-400'
									} ${d ? 'bg-[#0d1117] text-white placeholder-gray-600' : 'bg-white text-gray-900 placeholder-gray-400'}`}
								/>
								<button
									type='button'
									onMouseDown={(e) => e.preventDefault()}
									onClick={() => setShowConfirmPassword(!showConfirmPassword)}
									className='absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600'
									aria-label='Toggle confirm password visibility'
								>
									{showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
								</button>
							</div>
							<PasswordMatchHint
								password={profile.password}
								confirmPassword={profile.confirmPassword}
								dark={d}
							/>
						</div>
					</div>

					<PasswordStrength
						password={profile.password}
						showErrors={
							submitAttempted ||
							(passwordTouched &&
								profile.password.length > 0 &&
								!isPasswordValid(profile.password))
						}
						dark={d}
					/>
				</div>

				{/* Row 3 (Staff Size + Years in Operation) */}
				<div className='grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6'>
					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Staff Size
						</label>
						<input
							type='number'
							min={1}
							step={1}
							inputMode='numeric'
							placeholder='Number of employees'
							value={profile.staffSize}
							onKeyDown={(e) => {
								// Block decimal point, exponent and sign — staff size
								// is a whole positive number.
								if (['.', 'e', 'E', '+', '-'].includes(e.key)) {
									e.preventDefault()
								}
							}}
							onChange={(e) =>
								update(
									'staffSize',
									e.target.value.replace(/[^\d]/g, '')
								)
							}
							className={`w-full px-4 py-3 rounded-xl border text-sm outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-600 focus:border-[#00ffaa]/50' : 'bg-gray-50 border-gray-200 text-gray-900 focus:border-teal-400'}`}
						/>
						<p
							className={`mt-2 text-[11px] ${d ? 'text-gray-500' : 'text-gray-500'}`}
						>
							50 or fewer = Small business · more than 50 = Medium
						</p>
					</div>
					<div>
						<label
							className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							Years in Operation
						</label>
						<div className='flex gap-2'>
							{['0-2', '3-10', '10+'].map((y) => (
								<button
									key={y}
									type='button'
									onClick={() => update('operatingYears', y)}
									className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition ${profile.operatingYears === y ? (d ? 'bg-[#00ffaa]/10 border-[#00ffaa] text-[#00ffaa]' : 'bg-teal-50 border-teal-500 text-teal-700') : d ? 'border-white/10 text-gray-400 hover:border-white/20' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
								>
									{y}
								</button>
							))}
						</div>
					</div>
				</div>

				{/* Row 4 (Country + State) */}
				<div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6 ${industryOpen ? 'relative z-40' : ''}`}>
						<div>
							<label
								className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
							>
								Country
							</label>
							<div className='relative'>
								{useLocationTextFallback ? (
									<input
										type='text'
										placeholder='Country'
										value={selectedCountry}
										onChange={(e) => {
											setSelectedCountry(e.target.value)
											setSelectedState('')
										}}
										className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'}`}
									/>
								) : (
									<>
										<select
											value={selectedCountry}
											onChange={(e) => {
												setSelectedCountry(e.target.value)
												setSelectedState('')
											}}
											className={`w-full px-4 py-3 rounded-xl border text-sm appearance-none pr-10 focus:outline-none transition ${d ? 'bg-[#0d1117] border-white/10 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
										>
											<option value='' className={d ? 'bg-[#0d1117] text-white' : ''}>
												Country
											</option>
											{countriesData.map((c) => (
												<option
													key={c.name}
													value={c.name}
													className={d ? 'bg-[#0d1117] text-white' : ''}
												>
													{c.name}
												</option>
											))}
										</select>
										<ChevronDown className='w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none' />
									</>
								)}
							</div>
						</div>
						<div>
							<label
								className={`text-xs font-bold uppercase tracking-widest block mb-2 ${d ? 'text-gray-400' : 'text-gray-500'}`}
							>
								State
							</label>
							<div className='relative'>
								{useStateTextFallback ? (
									<input
										type='text'
										placeholder='State / Province'
										value={selectedState}
										onChange={(e) => setSelectedState(e.target.value)}
										disabled={!selectedCountry}
										className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none transition disabled:opacity-50 disabled:cursor-not-allowed ${d ? 'bg-[#0d1117] border-white/10 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'}`}
									/>
								) : (
									<>
										<select
											value={selectedState}
											onChange={(e) => setSelectedState(e.target.value)}
											disabled={!selectedCountry}
											className={`w-full px-4 py-3 rounded-xl border text-sm appearance-none pr-10 focus:outline-none transition disabled:opacity-50 disabled:cursor-not-allowed ${d ? 'bg-[#0d1117] border-white/10 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
										>
											<option value='' className={d ? 'bg-[#0d1117] text-white' : ''}>
												State
											</option>
											{selectedStates.map((s) => (
												<option
													key={s.name}
													value={s.name}
													className={d ? 'bg-[#0d1117] text-white' : ''}
												>
													{s.name}
												</option>
											))}
										</select>
										<ChevronDown className='w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none' />
									</>
								)}
							</div>
						</div>
				</div>

				{error && (
					<div className={`mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 ${d ? 'text-red-400' : 'text-red-600'} text-sm`}>
						<p>{error}</p>
						{showRecovery && (
							<div className='mt-3 flex flex-wrap gap-3'>
								<Link
									href='/dashboard/reports'
									className='inline-flex items-center gap-2 rounded-lg bg-[#f97316] px-4 py-2 text-xs font-bold text-gray-900 transition hover:bg-[#ea6c0a]'>
									<FileText className='h-3.5 w-3.5' />
									View report
								</Link>
								<Link
									href='/Auth/login?next=/dashboard/reports'
									className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition ${d ? 'border-white/15 text-white hover:bg-white/5' : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`}>
									Log in
								</Link>
							</div>
						)}
					</div>
				)}

				<div className='flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3'>
					<button
						onClick={onBack}
						className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border transition ${d ? 'border-white/10 text-gray-400 hover:bg-white/5' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
					>
						<ArrowLeft className='w-4 h-4' /> Previous
					</button>
					<button
						onClick={onContinue}
						disabled={loading}
						className='flex items-center justify-center gap-2 px-6 sm:px-8 py-3 rounded-xl bg-[#f97316] hover:bg-[#ea6c0a] text-gray-900 text-sm font-bold transition disabled:opacity-50'
					>
						{loading ? (
							<>
								<Loader className='w-4 h-4 animate-spin' />{' '}
								Starting...
							</>
						) : (
							<>
								Continue to Assessment{' '}
								<ArrowRight className='w-4 h-4' />
							</>
						)}
					</button>
				</div>
			</div>
		</div>
	)
}

// ─── Step 3: Question ──────────────────────────────────────────────────────────
function QuestionStep({
	dark,
	question,
	pillarName,
	currentIndex,
	totalQuestions,
	selectedOptionId,
	onAnswer,
	onNext,
	onPrev,
	submitting,
	answerInFlight,
	answerError,
}: {
	dark: boolean
	question: Question
	pillarName: string
	currentIndex: number
	totalQuestions: number
	selectedOptionId: string | null
	onAnswer: (optionId: string) => void
	onNext: () => void
	onPrev: () => void
	submitting: boolean
	answerInFlight: boolean
	answerError: string | null
}) {
	const d = dark
	const progress = ((currentIndex + 1) / totalQuestions) * 100
	const isLast = currentIndex === totalQuestions - 1

	const nextBtnRef = useRef<HTMLButtonElement | null>(null)

	// When the user advances to a new question, scroll the page to the top so
	// the question text + options are visible without manual scrolling. On
	// mobile this matters a lot — the question block sits below a 200+px
	// header chunk and the options are easy to miss otherwise.
	useEffect(() => {
		if (typeof window === 'undefined') return
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}, [currentIndex])

	// Once an answer is selected and successfully saved to the server,
	// auto-scroll to bring the Next button into view.
	useEffect(() => {
		if (typeof window === 'undefined') return
		if (selectedOptionId && !answerInFlight && !answerError) {
			nextBtnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
		}
	}, [selectedOptionId, answerInFlight, answerError])

	return (
		<div
			className={`min-h-screen flex flex-col ${d ? 'bg-[#0d1117]' : 'bg-gray-50'}`}
		>
			<div className='flex-1 px-4 sm:px-6 md:px-12 py-8'>
				{/* Escape hatch — users were getting stuck inside the question
				    flow with no obvious way back to the marketing pages. The
				    answers are auto-saved per turn so leaving is non-destructive. */}
				<Link
					href='/'
					className={`inline-flex items-center gap-1.5 mb-6 text-xs font-semibold uppercase tracking-widest transition ${d ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}`}
				>
					<ArrowLeft className='w-3.5 h-3.5' /> Back to home
				</Link>
				<div className='flex flex-wrap items-start justify-between gap-2 mb-2'>
					<div>
						<p className={`text-xs font-bold uppercase tracking-widest ${d ? 'text-[#00ffaa]' : 'text-teal-700'} mb-1`}>
							Current Pillar
						</p>
						<p
							className={`text-xl font-bold ${d ? 'text-white' : 'text-gray-900'}`}
						>
							{pillarName}
						</p>
					</div>
					<div className='text-right'>
						<p className='text-xs font-bold uppercase tracking-widest text-gray-500 mb-1'>
							Progress
						</p>
						<p
							className={`text-sm ${d ? 'text-gray-300' : 'text-gray-700'}`}
						>
							Question{' '}
							<span className='font-bold text-[#f97316]'>
								{currentIndex + 1}
							</span>{' '}
							of {totalQuestions}
						</p>
					</div>
				</div>
				{/* Progress bar — h-2 so it's clearly visible on phones; the
				    previous h-1 effectively vanished against the dark theme. */}
				<div
					className={`h-2 rounded-full mb-10 overflow-hidden ${d ? 'bg-white/10' : 'bg-gray-200'}`}
				>
					<div
						className={`h-full rounded-full ${d ? 'bg-[#00ffaa]' : 'bg-teal-500'} transition-all duration-500`}
						style={{ width: `${progress}%` }}
					/>
				</div>

				<div className='grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-stretch'>
					<div>
						<h2
							className={`text-3xl font-extrabold leading-tight mb-8 ${d ? 'text-white' : 'text-gray-900'}`}
						>
							{question.questionText}
						</h2>

						<div className='space-y-3'>
							{question.options
								.sort((a, b) => a.displayOrder - b.displayOrder)
								.map((opt) => {
									const selected = selectedOptionId === opt.id
									return (
										<button
											key={opt.id}
											onClick={() => onAnswer(opt.id)}
											className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border text-left transition ${
												selected
													? (d ? 'border-[#00ffaa] bg-[#00ffaa]/10' : 'border-teal-500 bg-teal-50')
													: d
														? 'border-white/10 bg-[#161b22] hover:border-white/20'
														: 'border-gray-200 bg-white hover:border-gray-300'
											}`}
										>
											<span
												className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
													selected
														? (d ? 'bg-[#00ffaa] text-gray-900' : 'bg-teal-500 text-white')
														: d
															? 'bg-[#243044] text-gray-400'
															: 'bg-gray-100 text-gray-600'
												}`}
											>
												{opt.optionLabel}
											</span>
											<span
												className={`text-sm font-medium ${selected ? (d ? 'text-white font-bold' : 'text-gray-900 font-bold') : d ? 'text-gray-300' : 'text-gray-700'}`}
											>
												{opt.optionText}
											</span>
											{selected && (
												<CheckCircle className={`w-5 h-5 ${d ? 'text-[#00ffaa]' : 'text-teal-600'} ml-auto`} />
											)}
										</button>
									)
								})}
						</div>
					</div>

					<div className='flex flex-col h-full'>
						<div
							className={`rounded-2xl overflow-hidden mb-0 relative flex-grow min-h-[320px] ${d ? 'bg-[#161b22]' : 'bg-gray-200'}`}
						>
							<Image
								src='/images/assessques.png'
								alt='Question'
								fill
								className='object-cover'
							/>
							<div className='absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 to-transparent'>
								<p className='text-xs font-bold text-[#f97316] uppercase tracking-wider'>
									{pillarName} Insight
								</p>
							</div>
						</div>
					</div>
				</div>

				{answerError && (
					<div className={`mt-6 p-3 rounded-xl bg-red-500/10 border border-red-500/30 ${d ? 'text-red-400' : 'text-red-600'} text-sm`}>
						{answerError} — please re-select an answer.
					</div>
				)}

				<div className='flex items-center justify-between mt-10'>
					<button
						onClick={onPrev}
						disabled={currentIndex === 0}
						className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold border transition ${
							currentIndex === 0
								? 'opacity-40 cursor-not-allowed'
								: ''
						} ${d ? 'border-white/10 text-white hover:bg-white/5' : 'border-gray-200 text-gray-700 hover:bg-gray-100'}`}
					>
						<ArrowLeft className='w-4 h-4' /> Previous
					</button>
					<button
						ref={nextBtnRef}
						onClick={onNext}
						disabled={
							!selectedOptionId ||
							submitting ||
							answerInFlight ||
							!!answerError
						}
						className={`flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold transition ${
							selectedOptionId &&
							!answerInFlight &&
							!answerError
								? 'bg-[#f97316] hover:bg-[#ea6c0a] text-gray-900'
								: 'bg-[#f97316]/40 text-gray-600 cursor-not-allowed'
						}`}
					>
						{submitting || answerInFlight ? (
							<>
								<Loader className='w-4 h-4 animate-spin' />{' '}
								Saving...
							</>
						) : isLast ? (
							<>
								Submit Assessment{' '}
								<CheckCircle className='w-4 h-4' />
							</>
						) : (
							<>
								Next Question <ArrowRight className='w-4 h-4' />
							</>
						)}
					</button>
				</div>
			</div>
		</div>
	)
}

// ─── Step 3b: Preparing questions ──────────────────────────────────────────────
function PreparingStep({
	dark,
	businessName,
}: {
	dark: boolean
	businessName?: string
}) {
	const d = dark
	const [progress, setProgress] = useState(10)
	const [messageIndex, setMessageIndex] = useState(0)

	useEffect(() => {
		const progressTimer = setInterval(() => {
			setProgress((p) => (p >= 92 ? 92 : Math.min(92, p + 6)))
		}, 180)
		const messageTimer = setInterval(() => {
			setMessageIndex((i) => (i + 1) % PREPARING_MESSAGES.length)
		}, 1100)
		return () => {
			clearInterval(progressTimer)
			clearInterval(messageTimer)
		}
	}, [])

	return (
		<div
			className={`min-h-screen flex flex-col ${d ? 'bg-[#0d1117]' : 'bg-gray-50'}`}
		>
			<div className='flex-1 flex flex-col items-center justify-center px-4 sm:px-6 md:px-8 py-10 md:py-16'>
				<div
					className={`flex items-center gap-2 px-4 py-2 rounded-full border mb-10 ${d ? 'border-white/10 bg-[#161b22]' : 'border-gray-200 bg-white'}`}
				>
					<span
						className={`w-2 h-2 rounded-full ${d ? 'bg-[#00ffaa]' : 'bg-teal-500'} animate-pulse`}
					/>
					<span
						className={`text-xs font-bold uppercase tracking-widest ${d ? 'text-gray-300' : 'text-gray-600'}`}
					>
						Preparing Your Assessment
					</span>
				</div>

				<div className='relative w-32 h-32 mb-10 flex items-center justify-center'>
					<div
						className='absolute inset-0 rounded-full border border-dashed border-white/20 animate-spin'
						style={{ animationDuration: '10s' }}
					/>
					<div
						className={`w-20 h-20 rounded-full border-4 border-[#f97316] flex items-center justify-center ${d ? 'bg-[#0d1117]' : 'bg-white'}`}
						style={{ boxShadow: '0 0 32px rgba(249,115,22,0.35)' }}
					>
						<Loader
							className='w-8 h-8 text-[#f97316] animate-spin'
							style={{ animationDuration: '2.5s' }}
						/>
					</div>
				</div>

				<h2
					className={`text-3xl md:text-4xl font-extrabold mb-3 text-center ${d ? 'text-white' : 'text-gray-900'}`}
				>
					Preparing your questions...
				</h2>
				<p
					className={`text-sm sm:text-base text-center mb-10 max-w-md ${d ? 'text-gray-400' : 'text-gray-600'}`}
				>
					We&apos;re pulling the right questions for{' '}
					{businessName?.trim() || 'your business'} and getting your
					session ready.
				</p>

				<div className='w-full max-w-md'>
					<div className='flex items-center justify-between mb-2'>
						<span
							className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest ${d ? 'text-[#00ffaa]' : 'text-teal-700'}`}
						>
							{PREPARING_MESSAGES[messageIndex]}
						</span>
						<span
							className={`text-xs font-mono ${d ? 'text-gray-400' : 'text-gray-500'}`}
						>
							{Math.round(progress)}%
						</span>
					</div>
					<div
						className={`h-2 rounded-full overflow-hidden ${d ? 'bg-white/10' : 'bg-gray-200'}`}
					>
						<div
							className='h-full rounded-full bg-gradient-to-r from-[#f97316] to-[#00ffaa] transition-all duration-300'
							style={{ width: `${progress}%` }}
						/>
					</div>
					<p
						className={`mt-3 text-xs text-center ${d ? 'text-gray-500' : 'text-gray-500'}`}
					>
						This usually takes a few seconds.
					</p>
				</div>
			</div>
		</div>
	)
}

// ─── Step 4: Processing ────────────────────────────────────────────────────────
function ProcessingStep({ dark }: { dark: boolean }) {
	const d = dark
	const [step, setStep] = useState(1)

	useEffect(() => {
		const t1 = setTimeout(() => setStep(2), 2000)
		const t2 = setTimeout(() => setStep(3), 4000)
		return () => {
			clearTimeout(t1)
			clearTimeout(t2)
		}
	}, [])

	const steps = [
		{
			num: '01',
			title: 'Calculating Health Score',
			desc: 'Core metabolic indicators processed.',
			done: step > 1,
			active: step === 1,
		},
		{
			num: '02',
			title: 'Mapping Risk Factors',
			desc: 'Scanning market volatility vectors.',
			done: step > 2,
			active: step === 2,
		},
		{
			num: '03',
			title: 'Synthesizing Insights',
			desc: 'Final editorial layer pending.',
			done: step > 3,
			active: step === 3,
		},
	]

	return (
		<div
			className={`min-h-screen flex flex-col ${d ? 'bg-[#0d1117]' : 'bg-gray-50'}`}
		>
			<div className='flex-1 flex flex-col items-center justify-center px-4 sm:px-6 md:px-8 py-10 md:py-16'>
				<div
					className={`flex items-center gap-2 px-4 py-2 rounded-full border mb-12 ${d ? 'border-white/10 bg-[#161b22]' : 'border-gray-200 bg-white'}`}
				>
					<span className={`w-2 h-2 rounded-full ${d ? 'bg-[#00ffaa]' : 'bg-teal-500'} animate-pulse`} />
					<span
						className={`text-xs font-bold uppercase tracking-widest ${d ? 'text-gray-300' : 'text-gray-600'}`}
					>
						Neural Processing Active
					</span>
				</div>

				<div className='relative mb-12'>
					<div
						className='w-48 h-48 rounded-full border border-dashed border-white/20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin'
						style={{ animationDuration: '8s' }}
					/>
					<div
						className='w-36 h-36 rounded-full border-4 border-[#f97316] flex items-center justify-center relative'
						style={{ boxShadow: '0 0 40px rgba(249,115,22,0.4)' }}
					>
						<div
							className={`w-20 h-20 rounded-full flex items-center justify-center ${d ? 'bg-[#0d1117]' : 'bg-gray-100'}`}
						>
							<BarChart2 className='w-8 h-8 text-[#f97316]' />
						</div>
						<div
							className='absolute inset-0 rounded-full border-4 border-transparent border-t-[#f97316] animate-spin'
							style={{ animationDuration: '1.5s' }}
						/>
					</div>
					<div className={`absolute top-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full ${d ? 'bg-[#00ffaa]' : 'bg-teal-500'}`} />
					<div className='absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-gray-500' />
				</div>

				<h2
					className={`text-4xl font-extrabold mb-3 ${d ? 'text-white' : 'text-gray-900'}`}
				>
					Analyzing your business...
				</h2>
				<p
					className={`text-base text-center mb-16 max-w-lg ${d ? 'text-gray-400' : 'text-gray-600'}`}
				>
					Synthesizing data across all pillars to identify strengths,
					risks, and patterns.
				</p>

				<div className='grid grid-cols-3 gap-5 w-full max-w-3xl'>
					{steps.map(({ num, title, desc, done, active }) => (
						<div
							key={num}
							className={`rounded-2xl p-5 border transition ${
								active
									? d
										? 'bg-[#1a2235] border-[#00ffaa]/40'
										: 'bg-white border-teal-400 shadow'
									: done
										? d
											? 'bg-[#161b22] border-white/10'
											: 'bg-white border-gray-200'
										: d
											? 'bg-[#161b22] border-white/5 opacity-50'
											: 'bg-gray-100 border-gray-200 opacity-50'
							}`}
						>
							{active && (
								<div className={`h-1 rounded-full ${d ? 'bg-[#00ffaa]' : 'bg-teal-500'} mb-4 w-3/4`} />
							)}
							<div className='flex items-center gap-2 mb-3'>
								<div
									className={`w-7 h-7 rounded-full flex items-center justify-center ${
										done
											? (d ? 'bg-[#00ffaa]' : 'bg-teal-500')
											: active
												? 'bg-[#f97316]'
												: d
													? 'bg-[#243044]'
													: 'bg-gray-300'
									}`}
								>
									{done ? (
										<CheckCircle className='w-4 h-4 text-gray-900' />
									) : active ? (
										<Loader className='w-4 h-4 text-gray-900 animate-spin' />
									) : (
										<span className='text-xs font-bold text-gray-400'>
											{num[1]}
										</span>
									)}
								</div>
								<span
									className={`text-xs font-bold uppercase tracking-widest ${active ? (d ? 'text-[#00ffaa]' : 'text-teal-700') : done ? (d ? 'text-gray-300' : 'text-gray-600') : 'text-gray-500'}`}
								>
									{active ? 'In Progress' : `Step ${num}`}
								</span>
							</div>
							<p
								className={`text-sm font-bold mb-1 ${active || done ? (d ? 'text-white' : 'text-gray-900') : 'text-gray-500'}`}
							>
								{title}
							</p>
							<p
								className={`text-xs ${active ? (d ? 'text-gray-300' : 'text-gray-600') : 'text-gray-500'}`}
							>
								{desc}
							</p>
						</div>
					))}
				</div>
			</div>
		</div>
	)
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function GeneralTestPage() {
	const { dark } = useTheme()
	// Skip the redundant "Let's Understand Your Business" intro screen — users
	// click "Start Free Scan" from the landing page and should land directly on
	// the profile form. The IntroStep component below is kept in case a future
	// onboarding flow wants to reintroduce it behind a flag.
	const [step, setStep] = useState<Step>('profile')
	const [currentIndex, setCurrentIndex] = useState(0)

	// Backend state
	const [sessionId, setSessionId] = useState<string | null>(null)
	const [businessSize, setBusinessSize] = useState<BusinessSize | null>(null)
	const [allQuestions, setAllQuestions] = useState<
		{ question: Question; pillarName: string }[]
	>([])
	const [answers, setAnswers] = useState<Record<string, string>>({}) // questionId -> selectedOptionId
	const [loading, setLoading] = useState(false)
	const [submitting, setSubmitting] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [showRecovery, setShowRecovery] = useState(false)
	const [submitAttempted, setSubmitAttempted] = useState(false)

	const [profile, setProfile] = useState<ProfileData>({
		leadEmail: '',
		phone: '',
		password: '',
		confirmPassword: '',
		staffSize: '',
		businessName: '',
		industry: '',
		location: '',
		operatingYears: '',
	})

	const [answerInFlight, setAnswerInFlight] = useState(false)
	const [answerError, setAnswerError] = useState<string | null>(null)

	// Fetch questions after the assessment session returns its businessSize.
	// Reset per-question progress when the size changes (e.g. user re-submits the profile).
	useEffect(() => {
		if (!sessionId) return
		let cancelled = false
		let transitionTimer: ReturnType<typeof setTimeout> | null = null

		setCurrentIndex(0)
		setAnswers({})
		setAnswerError(null)
		setAllQuestions([])

		async function fetchQuestions() {
			try {
				const res = await fetch(
					`${API_BASE}/questions/phase1?sessionId=${sessionId}`,
				)
				const data = await res.json()
				if (!res.ok)
					throw new Error(data.message || 'Failed to fetch questions')

				const flat: { question: Question; pillarName: string }[] = []
				data.pillars
					.sort(
						(a: Pillar, b: Pillar) =>
							a.displayOrder - b.displayOrder,
					)
					.forEach((pillar: Pillar) => {
						pillar.questions
							.sort(
								(a: Question, b: Question) =>
									a.displayOrder - b.displayOrder,
							)
							.forEach((q: Question) => {
								flat.push({
									question: q,
									pillarName: pillar.name,
								})
							})
					})

				if (flat.length === 0) {
					throw new Error(
						'No questions are available for your business yet. Please try again shortly.',
					)
				}

				if (cancelled) return
				setAllQuestions(flat)
				// Hold the preparing screen briefly after the fetch resolves so
				// it reads as a real step instead of a one-frame flash.
				transitionTimer = setTimeout(() => {
					if (!cancelled) setStep('questions')
				}, 1100)
			} catch (err: any) {
				if (cancelled) return
				console.error('Failed to load questions:', err)
				setError(err.message || 'Failed to load questions')
				// Drop the session so a retry from the profile form re-runs the
				// whole start + fetch flow instead of being stuck on a stale id.
				setSessionId(null)
				setStep('profile')
			}
		}
		fetchQuestions()

		return () => {
			cancelled = true
			if (transitionTimer) clearTimeout(transitionTimer)
		}
	}, [sessionId])

	// Start assessment session
	const handleStartAssessment = async () => {
		setSubmitAttempted(true)
		const missing: string[] = []
		if (!profile.businessName.trim()) missing.push('business name')
		if (!profile.industry.trim()) missing.push('industry')
		if (!profile.leadEmail.trim()) missing.push('email')
		if (!profile.phone.trim()) missing.push('phone number')
		if (!profile.password) missing.push('password')
		if (!profile.confirmPassword) missing.push('confirm password')
		if (!profile.staffSize.trim()) missing.push('staff size')
		if (!profile.location.trim()) missing.push('location')
		if (missing.length > 0) {
			setError(`Please fill in: ${missing.join(', ')}.`)
			return
		}

		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.leadEmail.trim())) {
			setError('Please enter a valid email address.')
			return
		}
		if (!/^\+?\d{10,15}$/.test(profile.phone.trim())) {
			setError('Phone number must be 10–15 digits (optionally starting with +).')
			return
		}
		if (!isPasswordValid(profile.password)) {
			setError('Please meet all 4 password requirements before continuing.')
			const el = document.getElementById('freescan-password')
			if (el) {
				el.scrollIntoView({ behavior: 'smooth', block: 'center' })
				el.focus()
			}
			return
		}
		if (profile.password !== profile.confirmPassword) {
			setError('Passwords do not match. Please re-enter your password.')
			const el = document.getElementById('freescan-confirm-password')
			if (el) {
				el.scrollIntoView({ behavior: 'smooth', block: 'center' })
				el.focus()
			}
			return
		}

		// Staff size must be a whole number ≥ 1 (no decimals / non-numerics).
		if (!/^\d+$/.test(profile.staffSize.trim())) {
			setError('Staff size must be a whole number (no decimals).')
			return
		}
		if (Number.parseInt(profile.staffSize.trim(), 10) < 1) {
			setError('Staff size must be at least 1.')
			return
		}

		setLoading(true)
		setError(null)
		setShowRecovery(false)
		setStep('preparing')
		// Stash the password so it can be used at registration if the user
		// isn't already registered; cleared once the session is established.
		if (typeof window !== 'undefined' && profile.password) {
			localStorage.setItem('pica.freeScanPassword', profile.password)
		}
		try {
			const res = await fetch(`${API_BASE}/assessment/start`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(
					Object.fromEntries(
						Object.entries(profile).filter(
							([k]) => k !== 'confirmPassword',
						),
					),
				),
			})
			const data = await res.json()

			if (res.status === 409) {
				// Account already exists — show an error so the user knows to log in
				setStep('profile')
				setShowRecovery(false)
				setError(
					data.message ||
						'An account with this email already exists. Please log in to continue.'
				)
				return
			}

			if (!res.ok)
				throw new Error(data.message || 'Failed to start assessment')

			// Auto-establish the session so the user lands straight in the
			// dashboard after the scan — no separate login step required.
			if (
				typeof window !== 'undefined' &&
				data.accessToken &&
				data.refreshToken &&
				data.user
			) {
				setSession(
					data.accessToken,
					data.refreshToken,
					data.user,
					true
				)
				// Clear the stashed password — it's no longer needed.
				localStorage.removeItem('pica.freeScanPassword')
			}

			const isResumed = /resuming/i.test(data.message ?? '')
			setSessionId(data.sessionId)
			setBusinessSize(data.businessSize)
			setLastSessionId(data.sessionId)

			if (isResumed) {
				try {
					const existing = await fetch(
						`${API_BASE}/assessment/${data.sessionId}/responses`,
					)
					if (existing.ok) {
						const existingData = await existing.json()
						const map: Record<string, string> = {}
						for (const r of existingData.responses ?? []) {
							map[r.questionId] = r.selectedOptionId
						}
						setAnswers(map)
					}
				} catch {
					// non-fatal — user can re-answer; backend upserts
				}
			}
			// Step changes to 'questions' once the fetch effect resolves.
		} catch (err: any) {
			setStep('profile')
			const raw = err?.message || 'Failed to start assessment'
			setError(raw.replace(/^[a-zA-Z0-9_.]+:\s*/, ''))
		} finally {
			setLoading(false)
		}
	}

	// Submit answer to backend
	const submitAnswer = async (
		questionId: string,
		selectedOptionId: string,
	): Promise<boolean> => {
		if (!sessionId) return false
		setAnswerInFlight(true)
		setAnswerError(null)
		try {
			const res = await fetch(
				`${API_BASE}/assessment/${sessionId}/answer`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ questionId, selectedOptionId }),
				},
			)
			const data = await res.json()
			if (!res.ok)
				throw new Error(data.message || 'Failed to save answer')
			return true
		} catch (err: any) {
			console.error('Failed to submit answer:', err)
			setAnswerError(err.message || 'Failed to save answer')
			setAnswers((prev) => {
				const next = { ...prev }
				delete next[questionId]
				return next
			})
			return false
		} finally {
			setAnswerInFlight(false)
		}
	}

	// Handle selecting an option
	const handleAnswer = (optionId: string) => {
		if (answerInFlight) return
		const currentQuestion = allQuestions[currentIndex]
		if (!currentQuestion) return

		setAnswers((prev) => ({
			...prev,
			[currentQuestion.question.id]: optionId,
		}))
		submitAnswer(currentQuestion.question.id, optionId)
	}

	// Handle next / submit
	const handleNext = async () => {
		if (answerInFlight || answerError) return
		if (currentIndex < allQuestions.length - 1) {
			setCurrentIndex(currentIndex + 1)
		} else {
			// Last question — submit the assessment
			setSubmitting(true)
			try {
				const res = await fetch(
					`${API_BASE}/assessment/${sessionId}/submit`,
					{
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
					},
				)
				const data = await res.json()
				if (!res.ok)
					throw new Error(
						data.message || 'Failed to submit assessment',
					)

				setStep('processing')
				// After processing animation, redirect to results
				setTimeout(() => {
					window.location.href = `/pages/result?sessionId=${sessionId}`
				}, 6000)
			} catch (err: any) {
				console.error('Failed to submit:', err)
				setError(err.message)
			} finally {
				setSubmitting(false)
			}
		}
	}

	const handlePrev = () => {
		if (currentIndex > 0) setCurrentIndex(currentIndex - 1)
	}

	if (step === 'profile')
		return (
			<ProfileStep
				dark={dark}
				profile={profile}
				setProfile={setProfile}
				onContinue={handleStartAssessment}
				onBack={() => {
					/* Intro step removed — Back returns to home instead. */
					if (typeof window !== 'undefined') window.location.href = '/'
				}}
				loading={loading}
				error={error}
				showRecovery={showRecovery}
				submitAttempted={submitAttempted}
			/>
		)
	if (step === 'preparing')
		return (
			<PreparingStep dark={dark} businessName={profile.businessName} />
		)
	if (step === 'questions' && allQuestions.length > 0) {
		const current = allQuestions[currentIndex]
		return (
			<QuestionStep
				dark={dark}
				question={current.question}
				pillarName={current.pillarName}
				currentIndex={currentIndex}
				totalQuestions={allQuestions.length}
				selectedOptionId={answers[current.question.id] || null}
				onAnswer={handleAnswer}
				onNext={handleNext}
				onPrev={handlePrev}
				submitting={submitting}
				answerInFlight={answerInFlight}
				answerError={answerError}
			/>
		)
	}
	if (step === 'processing') return <ProcessingStep dark={dark} />

	// Loading fallback
	return (
		<div className='min-h-screen flex items-center justify-center bg-[#0d1117]'>
			<Loader className='w-8 h-8 text-[#f97316] animate-spin' />
		</div>
	)
}
