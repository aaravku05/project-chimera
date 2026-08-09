import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Shield, FileText, Scale } from 'lucide-react';
import { ChimeraLogo } from './ChimeraLogo';

type LegalSection = 'privacy' | 'terms' | 'cookies';

const LAST_UPDATED = 'August 9, 2026';

const PrivacyPolicyContent = () => (
  <div className="space-y-8">
    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">1. Introduction</h2>
      <p>Project Chimera ("we", "us", or "our") operates the Project Chimera AI Cognition Platform (the "Service"). This Privacy Policy explains how we collect, use, disclose, and safeguard your personal data when you use our Service.</p>
      <p>By using the Service, you agree to the collection and use of information in accordance with this policy.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">2. Data We Collect</h2>
      <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">2.1 Account Information</h3>
      <ul className="list-disc pl-5 space-y-1">
        <li>Username, email address, and hashed password (bcrypt)</li>
        <li>Phone number (for WhatsApp verification)</li>
        <li>Google account UID (if using Google Sign-In)</li>
      </ul>
      <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">2.2 Usage Data</h3>
      <ul className="list-disc pl-5 space-y-1">
        <li>Chat session titles and message content</li>
        <li>Workspace configurations and membership data</li>
        <li>Knowledge graph nodes and edges created during AI interactions</li>
        <li>Rate limit request logs (timestamps only, auto-purged after 24 hours)</li>
      </ul>
      <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">2.3 Technical Data</h3>
      <ul className="list-disc pl-5 space-y-1">
        <li>IP address, browser type, and device information (via standard HTTP headers)</li>
        <li>Session tokens (JWT, stored client-side only)</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">3. How We Use Your Data</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>To provide and maintain the Service</li>
        <li>To authenticate your identity and secure your account</li>
        <li>To process your AI cognition requests through Google Gemini API</li>
        <li>To send transactional emails (verification, password reset) via Zoho SMTP</li>
        <li>To enforce rate limits and prevent abuse</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">4. Third-Party AI Processing</h2>
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
        <p className="text-sm font-bold text-amber-700 dark:text-amber-300 mb-2">⚠️ Google Gemini API (Free Tier) Notice</p>
        <p>During the public beta, Project Chimera uses the <strong>Google Gemini API Free Tier</strong>. Per Google's API Terms of Service, prompts and responses processed through the free tier may be logged by Google and used for model training and quality improvement purposes. We recommend avoiding submission of sensitive PII, financial data, or trade secrets through the Service during the beta period.</p>
      </div>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">5. Data Storage & Security</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Passwords are hashed using industry-standard bcrypt (never stored in plaintext)</li>
        <li>Data is stored in a PostgreSQL database hosted on secured cloud infrastructure</li>
        <li>All API communication is encrypted via HTTPS in production</li>
        <li>JWT tokens expire after 7 days and are signed with a server-side secret key</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">6. Your Rights (GDPR Compliance)</h2>
      <p>Under the General Data Protection Regulation (GDPR) and applicable data protection laws, you have the following rights:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Right to Access (Art. 15)</strong> — You can view all your personal data in the Account Settings panel.</li>
        <li><strong>Right to Data Portability (Art. 20)</strong> — You can export all your data as a JSON file via Account Settings → Privacy & Data → Download My Data Archive.</li>
        <li><strong>Right to Erasure (Art. 17)</strong> — You can permanently delete your account and all associated data via Account Settings → Privacy & Data → Delete My Account.</li>
        <li><strong>Right to Rectification (Art. 16)</strong> — You can update your display name and password at any time.</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">7. Data Retention</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Account data is retained for the lifetime of your account</li>
        <li>Rate limit logs are automatically purged after 24 hours</li>
        <li>Verification sessions expire and are cleaned up after 10 minutes</li>
        <li>Upon account deletion, all data is permanently and irreversibly erased</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">8. Data Sharing</h2>
      <p>We do <strong>not</strong> sell, rent, or share your personal data with third parties for marketing purposes. Data is only shared with:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li><strong>Google (Gemini API)</strong> — Your AI prompts are sent to Google for processing. See Section 4.</li>
        <li><strong>Zoho Mail</strong> — Your email address is used to send transactional emails only.</li>
        <li><strong>WhatsApp (Meta)</strong> — Your phone number is used for one-time verification via WhatsApp messaging.</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">9. Contact Us</h2>
      <p>For any privacy-related inquiries or data requests, contact us at:</p>
      <p className="font-bold text-indigo-600 dark:text-indigo-400">privacy@projectchimera.me</p>
    </section>
  </div>
);

const TermsOfServiceContent = () => (
  <div className="space-y-8">
    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">1. Acceptance of Terms</h2>
      <p>By accessing or using Project Chimera ("the Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not use the Service.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">2. Description of Service</h2>
      <p>Project Chimera is an AI Cognition Operating System that provides multi-agent AI processing, knowledge graph management, and conversational AI capabilities. The Service is currently in <strong>Public Beta (v1.0.0)</strong> and is provided "as is" without warranty of any kind.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">3. Account Registration</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>You must provide accurate and complete registration information</li>
        <li>You are responsible for maintaining the security of your account credentials</li>
        <li>You must be at least 13 years of age to use the Service</li>
        <li>One person may not maintain more than one account</li>
        <li>Phone verification via WhatsApp is required to activate your account</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">4. Acceptable Use</h2>
      <p>You agree NOT to use the Service to:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Generate content that is illegal, harmful, threatening, abusive, or harassing</li>
        <li>Attempt to bypass rate limits or abuse the AI processing pipeline</li>
        <li>Reverse-engineer, decompile, or disassemble any part of the Service</li>
        <li>Use automated scripts or bots to access the Service without authorization</li>
        <li>Impersonate another person or entity</li>
        <li>Upload or transmit viruses, malware, or malicious code</li>
        <li>Attempt to gain unauthorized access to other users' accounts or data</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">5. AI-Generated Content</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>AI responses are generated by Google Gemini and may contain inaccuracies or errors</li>
        <li>You are solely responsible for verifying the accuracy of AI-generated content before acting on it</li>
        <li>We do not guarantee the completeness, reliability, or suitability of any AI output</li>
        <li>AI-generated content should not be used as a substitute for professional advice (legal, medical, financial, etc.)</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">6. Rate Limits & Fair Usage</h2>
      <p>The Service enforces rate limits based on your account tier:</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs mt-2 border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-700">
              <th className="text-left p-2 font-bold">Tier</th>
              <th className="text-left p-2 font-bold">Requests / Day</th>
              <th className="text-left p-2 font-bold">Requests / Min</th>
            </tr>
          </thead>
          <tbody className="text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-100 dark:border-zinc-800"><td className="p-2">Free</td><td className="p-2">3</td><td className="p-2">1</td></tr>
            <tr className="border-b border-zinc-100 dark:border-zinc-800"><td className="p-2">Welcome (Beta)</td><td className="p-2">30</td><td className="p-2">2</td></tr>
            <tr className="border-b border-zinc-100 dark:border-zinc-800"><td className="p-2">Pro</td><td className="p-2">150</td><td className="p-2">5</td></tr>
            <tr><td className="p-2">Ultra</td><td className="p-2">Unlimited</td><td className="p-2">15</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">7. Intellectual Property</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>The Service, its design, code, and branding are the intellectual property of Project Chimera</li>
        <li>You retain ownership of any original content you submit to the Service</li>
        <li>By using the Service, you grant us a limited license to process your content for the purpose of providing the Service</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">8. Beta Disclaimer</h2>
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
        <p>The Service is currently in <strong>Public Beta</strong>. During the beta period:</p>
        <ul className="list-disc pl-5 space-y-1 mt-2">
          <li>Features may change, break, or be removed without notice</li>
          <li>Data loss may occur due to infrastructure changes</li>
          <li>Service uptime is not guaranteed</li>
          <li>Support is provided on a best-effort basis</li>
        </ul>
      </div>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">9. Limitation of Liability</h2>
      <p>TO THE MAXIMUM EXTENT PERMITTED BY LAW, PROJECT CHIMERA SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, OR GOODWILL, ARISING OUT OF OR RELATED TO YOUR USE OF THE SERVICE.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">10. Termination</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>We reserve the right to suspend or terminate your account at any time for violations of these Terms</li>
        <li>You may delete your account at any time via Account Settings → Privacy & Data</li>
        <li>Upon termination, all your data will be permanently erased per our data retention policy</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">11. Governing Law</h2>
      <p>These Terms shall be governed by and construed in accordance with the laws of India. Any disputes arising from these Terms shall be subject to the exclusive jurisdiction of the courts in India.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">12. Changes to Terms</h2>
      <p>We reserve the right to modify these Terms at any time. Changes will be effective immediately upon posting. Continued use of the Service after changes constitutes acceptance of the updated Terms.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">13. Contact</h2>
      <p>For questions about these Terms, contact us at:</p>
      <p className="font-bold text-indigo-600 dark:text-indigo-400">legal@projectchimera.me</p>
    </section>
  </div>
);

const CookiePolicyContent = () => (
  <div className="space-y-8">
    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">1. What Are Cookies</h2>
      <p>Cookies are small text files stored on your device by your web browser. They are widely used to make websites work more efficiently and provide information to website owners.</p>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">2. How We Use Cookies</h2>
      <p>Project Chimera uses minimal cookies and local storage for essential functionality only:</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs mt-2 border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-700">
              <th className="text-left p-2 font-bold">Name</th>
              <th className="text-left p-2 font-bold">Purpose</th>
              <th className="text-left p-2 font-bold">Type</th>
              <th className="text-left p-2 font-bold">Expiry</th>
            </tr>
          </thead>
          <tbody className="text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-100 dark:border-zinc-800">
              <td className="p-2 font-mono">chimera_token</td>
              <td className="p-2">Authentication JWT</td>
              <td className="p-2">Essential</td>
              <td className="p-2">7 days</td>
            </tr>
            <tr className="border-b border-zinc-100 dark:border-zinc-800">
              <td className="p-2 font-mono">chimera_theme</td>
              <td className="p-2">Dark/Light mode preference</td>
              <td className="p-2">Functional</td>
              <td className="p-2">Persistent</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">3. No Tracking Cookies</h2>
      <p>We do <strong>not</strong> use:</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>Google Analytics or any analytics tracking cookies</li>
        <li>Advertising or retargeting cookies</li>
        <li>Third-party social media tracking pixels</li>
        <li>Cross-site tracking of any kind</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">4. Managing Cookies</h2>
      <p>You can control cookies through your browser settings. Note that disabling essential cookies (authentication token) will prevent you from logging into the Service.</p>
    </section>
  </div>
);

const pageConfig: Record<LegalSection, { title: string; subtitle: string; icon: React.ReactNode; content: React.ReactNode }> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How we collect, use, and protect your data',
    icon: <Shield className="w-5 h-5" />,
    content: <PrivacyPolicyContent />,
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Rules and conditions for using Project Chimera',
    icon: <Scale className="w-5 h-5" />,
    content: <TermsOfServiceContent />,
  },
  cookies: {
    title: 'Cookie Policy',
    subtitle: 'How we use cookies and local storage',
    icon: <FileText className="w-5 h-5" />,
    content: <CookiePolicyContent />,
  },
};

export const LegalPage: React.FC = () => {
  const { section } = useParams<{ section: string }>();
  const navigate = useNavigate();
  const key = (section || 'privacy') as LegalSection;
  const config = pageConfig[key] || pageConfig.privacy;

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 via-white to-zinc-100 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 text-zinc-700 dark:text-zinc-300">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-zinc-950/80 border-b border-zinc-200/60 dark:border-zinc-800/60">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-zinc-500" />
            </button>
            <ChimeraLogo size="sm" subtitle="" showBetaBadge={false} onClick={() => navigate('/')} />
          </div>
          {/* Legal Nav Pills */}
          <nav className="hidden md:flex items-center gap-1">
            {(['privacy', 'terms', 'cookies'] as LegalSection[]).map((s) => (
              <button
                key={s}
                onClick={() => navigate(`/legal/${s}`)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  key === s
                    ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20'
                    : 'text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {s === 'privacy' ? 'Privacy' : s === 'terms' ? 'Terms' : 'Cookies'}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Page Content */}
      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Header Section */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
              {config.icon}
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-zinc-900 dark:text-zinc-100 tracking-tight">
                {config.title}
              </h1>
              <p className="text-xs text-zinc-400 font-medium mt-0.5">{config.subtitle}</p>
            </div>
          </div>
          <p className="text-xs text-zinc-400 font-mono">Last updated: {LAST_UPDATED}</p>
        </div>

        {/* Legal Content */}
        <article className="prose prose-sm dark:prose-invert prose-zinc max-w-none text-[13px] leading-relaxed font-medium">
          {config.content}
        </article>

        {/* Mobile Legal Nav (bottom) */}
        <nav className="md:hidden flex items-center justify-center gap-2 mt-12 pt-8 border-t border-zinc-200/50 dark:border-zinc-800/50">
          {(['privacy', 'terms', 'cookies'] as LegalSection[]).map((s) => (
            <button
              key={s}
              onClick={() => navigate(`/legal/${s}`)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                key === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
              }`}
            >
              {s === 'privacy' ? 'Privacy' : s === 'terms' ? 'Terms' : 'Cookies'}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-zinc-200/50 dark:border-zinc-800/50 text-center">
          <p className="text-[11px] text-zinc-400 font-medium">
            © {new Date().getFullYear()} Project Chimera. All rights reserved.
          </p>
        </footer>
      </main>
    </div>
  );
};
