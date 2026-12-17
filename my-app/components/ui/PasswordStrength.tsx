'use client'

import { Check, X } from 'lucide-react'

export interface PasswordRule {
	id: string
	label: string
	test: (password: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
	{ id: 'length', label: '8+ characters', test: (p) => p.length >= 8 },
	{ id: 'upper', label: 'Uppercase (A-Z)', test: (p) => /[A-Z]/.test(p) },
	{ id: 'lower', label: 'Lowercase (a-z)', test: (p) => /[a-z]/.test(p) },
	{ id: 'number', label: 'Number (0-9)', test: (p) => /[0-9]/.test(p) },
]

export function isPasswordValid(password: string): boolean {
	return PASSWORD_RULES.every((rule) => rule.test(password))
}

export function getMissingPasswordRuleLabels(password: string): string[] {
	return PASSWORD_RULES.filter((rule) => !rule.test(password)).map((rule) => rule.label)
}

interface PasswordStrengthProps {
	password: string
	visible?: boolean
	showErrors?: boolean
	dark?: boolean
}

export default function PasswordStrength({
	password,
	visible = true,
	showErrors = false,
	dark = false,
}: PasswordStrengthProps) {
	if (!visible) return null

	const results = PASSWORD_RULES.map((rule) => rule.test(password))
	const met = results.filter(Boolean).length
	const total = PASSWORD_RULES.length
	const allMet = met === total
	const hasInput = password.length > 0
	const isErrorState = showErrors && !allMet

	const segmentActiveColor = allMet
		? 'bg-emerald-500'
		: isErrorState
			? 'bg-rose-500'
			: 'bg-amber-500'

	const statusText = allMet
		? 'Ready'
		: isErrorState
			? `${met}/${total} met`
			: `${met}/${total}`

	const statusColor = allMet
		? dark
			? 'text-emerald-400'
			: 'text-emerald-700'
		: isErrorState
			? dark
				? 'text-rose-400'
				: 'text-rose-600'
			: dark
				? 'text-gray-400'
				: 'text-gray-600'

	return (
		<div
			className={`mt-2.5 rounded-xl border px-3.5 py-3 transition-colors ${
				allMet
					? dark
						? 'border-emerald-500/30 bg-emerald-500/5'
						: 'border-emerald-200 bg-emerald-50/70'
					: isErrorState
						? dark
							? 'border-rose-500/40 bg-rose-500/5'
							: 'border-rose-200 bg-rose-50/70'
						: dark
							? 'border-white/10 bg-[#0f1722]'
							: 'border-gray-200 bg-gray-50'
			}`}
			aria-live='polite'
		>
			<div className='mb-2 flex items-center justify-between gap-2'>
				<span
					className={`text-xs font-medium ${
						allMet
							? dark
								? 'text-emerald-400'
								: 'text-emerald-700'
							: isErrorState
								? dark
									? 'text-rose-400'
									: 'text-rose-600'
								: dark
									? 'text-gray-300'
									: 'text-gray-700'
					}`}
				>
					{allMet ? 'Password meets all requirements' : 'Password must include:'}
				</span>
				<span className={`text-xs font-semibold ${statusColor}`}>
					{statusText}
				</span>
			</div>

			{/* 4 discrete segments so partial progress never reads as "good enough" */}
			<div className='mb-2.5 grid grid-cols-4 gap-1.5'>
				{PASSWORD_RULES.map((rule, i) => (
					<div
						key={rule.id}
						className={`h-1 rounded-full transition-colors duration-200 ${
							i < met
								? segmentActiveColor
								: isErrorState
									? dark
										? 'bg-rose-500/20'
										: 'bg-rose-200'
									: dark
										? 'bg-white/10'
										: 'bg-gray-200'
						}`}
					/>
				))}
			</div>

			<ul className='grid grid-cols-2 gap-x-3 gap-y-1.5'>
				{PASSWORD_RULES.map((rule, i) => {
					const passed = results[i]
					const failed = !passed && (isErrorState || (hasInput && showErrors))
					return (
						<li key={rule.id} className='flex items-center gap-1.5'>
							<span
								className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
									passed
										? 'border-emerald-500 bg-emerald-500 text-white'
										: failed
											? dark
												? 'border-rose-400 bg-rose-500/15 text-rose-400'
												: 'border-rose-500 bg-rose-100 text-rose-600'
											: dark
												? 'border-gray-500 text-transparent'
												: 'border-gray-300 text-transparent'
								}`}
							>
								{passed ? (
									<Check className='h-2.5 w-2.5' strokeWidth={3} />
								) : failed ? (
									<X className='h-2.5 w-2.5' strokeWidth={3} />
								) : (
									<Check className='h-2.5 w-2.5' strokeWidth={3} />
								)}
							</span>
							<span
								className={`text-xs leading-tight transition-colors ${
									passed
										? dark
											? 'font-medium text-emerald-400'
											: 'font-medium text-emerald-700'
										: failed
											? dark
												? 'font-medium text-rose-400'
												: 'font-medium text-rose-600'
											: dark
												? 'text-gray-300'
												: 'text-gray-600'
								}`}
							>
								{rule.label}
							</span>
						</li>
					)
				})}
			</ul>
		</div>
	)
}

export function PasswordMatchHint({
	password,
	confirmPassword,
	dark = false,
}: {
	password: string
	confirmPassword: string
	dark?: boolean
}) {
	if (!confirmPassword) return null

	const matches = password === confirmPassword

	return (
		<p
			className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
				matches
					? dark
						? 'text-emerald-400'
						: 'text-emerald-700'
					: dark
						? 'text-rose-400'
						: 'text-rose-600'
			}`}
			aria-live='polite'
		>
			{matches ? (
				<>
					<Check className='h-3.5 w-3.5 shrink-0' strokeWidth={2.5} />
					Passwords match
				</>
			) : (
				<>
					<X className='h-3.5 w-3.5 shrink-0' strokeWidth={2.5} />
					Passwords do not match
				</>
			)}
		</p>
	)
}
