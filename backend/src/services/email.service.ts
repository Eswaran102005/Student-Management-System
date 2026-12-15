import nodemailer from 'nodemailer';
import { config } from '../config/index';
import { smtpCircuitBreaker } from '../utils/circuitBreaker';
import { retryWithBackoff } from '../utils/retry';

let transporterPromise: Promise<nodemailer.Transporter> | null = null;
let isUsingEthereal = false;

function isUsingGmailTransport(): boolean {
  return Boolean(
    (config.smtp.host && config.smtp.host.toLowerCase().includes('gmail')) ||
      (config.smtp.user && config.smtp.user.toLowerCase().includes('@gmail.com'))
  );
}

function getSenderAddress(): string {
  const configuredFrom = config.smtp.from?.trim() || '';
  const configuredUser = config.smtp.user?.trim() || '';

  if (isUsingGmailTransport() && configuredUser) {
    // Gmail requires From address to match the authenticated Gmail account to pass DMARC/SPF
    if (
      !configuredFrom ||
      configuredFrom.includes('noreply@eduattend.edu') ||
      configuredFrom.includes('demo.edu') ||
      !configuredFrom.toLowerCase().includes(configuredUser.toLowerCase())
    ) {
      return `EduAttend Admissions <${configuredUser}>`;
    }
  }

  return configuredFrom || (configuredUser ? `EduAttend Admissions <${configuredUser}>` : 'EduAttend <noreply@eduattend.edu>');
}

const PLACEHOLDER_USERS = new Set([
  'attendance_system@demo.edu',
  'your-email@gmail.com',
  'your-verified-gmail-address',
]);

const PLACEHOLDER_PASSWORDS = new Set([
  'secret_pass',
  'xxxx xxxx xxxx xxxx',
  'your-google-app-password',
  'your-16-character-app-password',
]);

export async function getTransporter(): Promise<nodemailer.Transporter> {
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    if (process.env.NODE_ENV === 'test') {
      isUsingEthereal = false;
      return nodemailer.createTransport({
        streamTransport: true,
        newline: 'windows',
      });
    }

    const smtpUser = config.smtp.user?.trim() || '';
    const smtpPass = config.smtp.pass?.trim() || '';

    const hasRealCredentials =
      Boolean(smtpUser) &&
      Boolean(smtpPass) &&
      !PLACEHOLDER_USERS.has(smtpUser) &&
      !PLACEHOLDER_PASSWORDS.has(smtpPass);

    if (!hasRealCredentials) {
      const err: any = new Error(
        'SMTP email delivery is not configured. Please set real SMTP_USER (your Gmail address) and SMTP_PASS (16-char Google App Password) in .env and restart the backend server.'
      );
      err.code = 'SMTP_NOT_CONFIGURED';
      throw err;
    }

    const isGmail = isUsingGmailTransport();
    const cleanPassword = smtpPass.replace(/\s+/g, '');

    if (isGmail) {
      const preferredPort = config.smtp.port === 587 ? 587 : 465;
      const portsToTry = preferredPort === 465 ? [465, 587] : [587, 465];
      let lastError: any = null;

      for (const port of portsToTry) {
        const transportOptions: any = {
          host: 'smtp.gmail.com',
          port,
          secure: port === 465,
          requireTLS: port === 587,
          auth: {
            user: smtpUser,
            pass: cleanPassword,
          },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        };

        try {
          const liveTransporter = nodemailer.createTransport(transportOptions);
          await liveTransporter.verify();
          console.log(`✅ [EMAIL SERVICE] Live Gmail SMTP connected successfully on port ${port} (${smtpUser})`);
          isUsingEthereal = false;
          return liveTransporter;
        } catch (smtpErr: any) {
          lastError = smtpErr;
          const isAuthErr = smtpErr?.code === 'EAUTH' || smtpErr?.responseCode === 535;
          if (isAuthErr) {
            console.error(`❌ [EMAIL SERVICE] Gmail SMTP authentication rejected for ${smtpUser}: ${smtpErr.message}`);
            const authError: any = new Error(
              `Gmail rejected SMTP login for ${smtpUser}. Ensure 2-Step Verification is enabled and SMTP_PASS is a valid 16-character Google App Password (not your regular Gmail login password).`
            );
            authError.code = 'SMTP_AUTH_FAILED';
            throw authError;
          }
          console.warn(`⚠️ [EMAIL SERVICE] Gmail port ${port} failed (${smtpErr.message}), trying fallback port...`);
        }
      }

      const netError: any = new Error(
        `Unable to connect to Gmail SMTP (smtp.gmail.com): ${lastError?.message || 'Connection timed out'}`
      );
      netError.code = 'SMTP_CONNECTION_FAILED';
      throw netError;
    }

    const transportOptions: any = {
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: smtpUser,
        pass: cleanPassword,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    };

    try {
      const liveTransporter = nodemailer.createTransport(transportOptions);
      await liveTransporter.verify();
      console.log(`✅ [EMAIL SERVICE] Live SMTP connected successfully via ${config.smtp.host} (${smtpUser})`);
      isUsingEthereal = false;
      return liveTransporter;
    } catch (smtpErr: any) {
      console.error(`❌ [EMAIL SERVICE] Live SMTP connection failed: ${smtpErr.message}`);
      throw new Error(`SMTP connection failed (${config.smtp.host}): ${smtpErr.message}`);
    }
  })().catch((err) => {
    // Allow future requests to retry transporter initialization rather than caching a rejected promise
    transporterPromise = null;
    throw err;
  });

  return transporterPromise;
}

export function isEtherealTransport(): boolean {
  return isUsingEthereal;
}

/**
 * Base Email Wrapper with Responsive EduAttend Branded Template
 */
function renderEduAttendEmail(title: string, contentHtml: string): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #FFF8F6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #292126;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed;">
        <tr>
          <td align="center" style="padding: 32px 16px;">
            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #EADDE0; box-shadow: 0 8px 30px rgba(128, 0, 33, 0.06);">
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #800021 0%, #4D0014 100%); padding: 32px 36px; text-align: center;">
                  <h1 style="color: #ffffff; font-size: 24px; font-weight: 800; margin: 0; letter-spacing: -0.5px;">EduAttend</h1>
                  <p style="color: #FFD9E2; font-size: 13px; font-weight: 600; margin: 6px 0 0 0; text-transform: uppercase; letter-spacing: 1px;">Apex College Management & Attendance</p>
                </td>
              </tr>
              <!-- Body -->
              <tr>
                <td style="padding: 36px 36px 28px 36px;">
                  ${contentHtml}
                </td>
              </tr>
              <!-- Security Warning -->
              <tr>
                <td style="padding: 0 36px 28px 36px;">
                  <div style="background-color: #FFF0F3; border-left: 4px solid #800021; padding: 14px 16px; border-radius: 8px;">
                    <p style="color: #66001A; font-size: 12px; line-height: 1.5; margin: 0;">
                      <strong>Security Notice:</strong> EduAttend administrators will never ask for your password, OTP, or multi-factor recovery codes. If you did not initiate this action, please contact security immediately.
                    </p>
                  </div>
                </td>
              </tr>
              <!-- Footer -->
              <tr>
                <td style="background-color: #FFF8F6; padding: 24px 36px; border-top: 1px solid #EADDE0; text-align: center;">
                  <p style="color: #81747A; font-size: 12px; margin: 0 0 6px 0;">
                    &copy; ${new Date().getFullYear()} EduAttend Systems. All rights reserved.
                  </p>
                  <p style="color: #B5A7AD; font-size: 11px; margin: 0;">
                    Campus Gateways &bull; Student Records &bull; Biometric Attendance Portal
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

// ----------------------------------------------------
// 1. STUDENT REGISTRATION OTP
// ----------------------------------------------------
export async function sendStudentOtpEmail(toEmail: string, otp: string, studentName?: string) {
  const transporter = await getTransporter();
  const name = studentName || 'Applicant';

  const contentHtml = `
    <h2 style="color: #292126; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Student Email Verification</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">
      Hello <strong>${name}</strong>,<br/>
      Thank you for initiating your student admission self-registration with EduAttend. Please use the verification code below to authenticate your email address.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <div style="display: inline-block; background-color: #FFF0F3; border: 2px dashed #800021; border-radius: 12px; padding: 16px 36px;">
        <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #800021;">${otp}</span>
      </div>
      <p style="color: #81747A; font-size: 12px; margin-top: 10px; margin-bottom: 0;">This verification code is valid for exactly <strong>30 seconds</strong>.</p>
    </div>
    <p style="color: #53434B; font-size: 14px; line-height: 1.5; margin-bottom: 16px;">
      Enter this 6-digit code on the registration page to authenticate your email and complete your institutional profile.
    </p>
    <div style="background-color: #FFF8F6; border: 1px solid #EADDE0; border-radius: 8px; padding: 12px 16px; margin: 20px 0;">
      <p style="color: #800021; font-size: 12px; line-height: 1.5; margin: 0; font-weight: 600;">
        🔒 Security Warning: Do not share this OTP with anyone. EduAttend staff and administrators will never ask for your verification code.
      </p>
    </div>
    <p style="color: #81747A; font-size: 12px; line-height: 1.4; margin-top: 20px;">
      If you did not request this verification, please safely ignore this email. No account will be registered.
    </p>
  `;

  const senderAddress = getSenderAddress();

  const mailOptions = {
    from: senderAddress,
    to: toEmail,
    subject: `EduAttend – Student Email Verification Code`,
    html: renderEduAttendEmail('EduAttend – Student Email Verification Code', contentHtml),
    text: `Hello ${name},\n\nYour EduAttend student email verification code is: ${otp}\nThis code is valid for 30 seconds.\n\nSecurity Warning: Never share this code with anyone.\nIf you did not request this, please ignore this email.\n\nEduAttend Admissions Portal`,
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  if (Array.isArray((info as any).rejected) && (info as any).rejected.length > 0) {
    throw new Error(`Email recipient rejected by mail provider: ${(info as any).rejected.join(', ')}`);
  }
  return { messageId: info.messageId };
}

// ----------------------------------------------------
// 2. STUDENT REGISTRATION CONFIRMATION (PENDING APPROVAL)
// ----------------------------------------------------
export async function sendStudentRegistrationConfirmationEmail(toEmail: string, studentName: string, applicationId: string) {
  const transporter = await getTransporter();

  const contentHtml = `
    <h2 style="color: #292126; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Registration Submitted</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
      Dear <strong>${studentName}</strong>,<br/>
      Your student registration application has been received and logged under reference ID:
    </p>
    <div style="background-color: #FFF0F3; border-radius: 10px; padding: 16px; margin: 20px 0; text-align: center;">
      <span style="font-size: 18px; font-weight: 700; color: #800021;">Application Ref: ${applicationId}</span>
    </div>
    <p style="color: #53434B; font-size: 14px; line-height: 1.6;">
      Your application is currently <strong>Pending Institutional Review</strong>. Once verified and approved by the academic office or Principal, you will receive an account activation confirmation with instructions to access the student portal.
    </p>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `Registration Received - Application Ref #${applicationId}`,
    html: renderEduAttendEmail('Student Registration Submitted', contentHtml),
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId };
}

// ----------------------------------------------------
// 3. STUDENT APPROVAL & ACTIVATION
// ----------------------------------------------------
export async function sendStudentApprovalEmail(toEmail: string, studentName: string, registerNo: string) {
  const transporter = await getTransporter();
  const loginUrl = `${config.clientUrl}/login`;

  const contentHtml = `
    <h2 style="color: #047857; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Application Approved & Account Activated</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
      Congratulations <strong>${studentName}</strong>!<br/>
      Your student registration has been verified and approved by the institution.
    </p>
    <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 10px; padding: 18px; margin: 24px 0;">
      <p style="margin: 0 0 6px 0; font-size: 14px; color: #065F46;"><strong>Official Register Number:</strong> ${registerNo}</p>
      <p style="margin: 0; font-size: 14px; color: #065F46;"><strong>Login Email:</strong> ${toEmail}</p>
    </div>
    <div style="text-align: center; margin: 30px 0;">
      <a href="${loginUrl}" style="background-color: #800021; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block;">
        Sign In to Student Portal
      </a>
    </div>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `Account Activated - Welcome to EduAttend (${registerNo})`,
    html: renderEduAttendEmail('Account Activated', contentHtml),
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId };
}

// ----------------------------------------------------
// 4. STUDENT REJECTION NOTICE
// ----------------------------------------------------
export async function sendStudentRejectionEmail(toEmail: string, studentName: string, reason?: string) {
  const transporter = await getTransporter();

  const contentHtml = `
    <h2 style="color: #B91C1C; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Registration Update</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
      Dear <strong>${studentName}</strong>,<br/>
      Your student registration application could not be approved at this time.
    </p>
    <div style="background-color: #FEF2F2; border-left: 4px solid #DC2626; padding: 14px 18px; margin: 20px 0; border-radius: 6px;">
      <p style="color: #991B1B; font-size: 14px; margin: 0;">
        <strong>Reason:</strong> ${reason || 'Incomplete academic documentation or mismatched enrolment records.'}
      </p>
    </div>
    <p style="color: #53434B; font-size: 14px; line-height: 1.6;">
      Please contact your institutional admissions coordinator or department advisor to resolve this discrepancy.
    </p>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `EduAttend Registration Update`,
    html: renderEduAttendEmail('Registration Status Notice', contentHtml),
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId };
}

// ----------------------------------------------------
// 5. STAFF & ADMIN OFFICIAL INVITATION
// ----------------------------------------------------
export async function sendStaffInvitationEmail(
  toEmail: string,
  inviterName: string,
  roleName: string,
  department: string | null,
  invitationToken: string
) {
  const transporter = await getTransporter();
  const acceptUrl = `${config.clientUrl}/invitation/accept?token=${invitationToken}`;

  const contentHtml = `
    <h2 style="color: #292126; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Institutional Staff Invitation</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
      You have been invited by <strong>${inviterName}</strong> to join the institution portal with the following role:
    </p>
    <div style="background-color: #FFF0F3; border: 1px solid #EADDE0; border-radius: 12px; padding: 20px; margin: 24px 0;">
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #292126;"><strong>Assigned Role:</strong> <span style="color: #800021; font-weight: 700;">${roleName}</span></p>
      ${department ? `<p style="margin: 0 0 8px 0; font-size: 14px; color: #292126;"><strong>Department:</strong> ${department}</p>` : ''}
      <p style="margin: 0; font-size: 14px; color: #292126;"><strong>Official Email:</strong> ${toEmail}</p>
    </div>
    <p style="color: #53434B; font-size: 14px; line-height: 1.6; margin-bottom: 28px;">
      To complete your secure profile setup, verify your email and enroll your Multi-Factor Authentication (MFA), please click the activation link below. This invitation link is valid for <strong>72 hours</strong>.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${acceptUrl}" style="background-color: #800021; color: #ffffff; text-decoration: none; padding: 14px 34px; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block;">
        Accept Invitation & Setup Account
      </a>
    </div>
    <p style="color: #81747A; font-size: 12px; line-height: 1.4; word-break: break-all;">
      If the button does not work, copy and paste this link in your browser:<br/>
      <a href="${acceptUrl}" style="color: #800021;">${acceptUrl}</a>
    </p>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `Invitation to join EduAttend as ${roleName}`,
    html: renderEduAttendEmail('Official Staff Invitation', contentHtml),
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId, previewUrl: undefined };
}

// ----------------------------------------------------
// 6. STAFF OFFICIAL EMAIL OTP
// ----------------------------------------------------
export async function sendStaffOtpEmail(toEmail: string, otp: string) {
  const transporter = await getTransporter();

  const contentHtml = `
    <h2 style="color: #292126; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Official Email Verification Code</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">
      Please enter the following 6-digit one-time code to authenticate your official email and proceed with your account setup.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <div style="display: inline-block; background-color: #FFF0F3; border: 2px dashed #800021; border-radius: 12px; padding: 16px 36px;">
        <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #800021;">${otp}</span>
      </div>
      <p style="color: #81747A; font-size: 12px; margin-top: 10px; margin-bottom: 0;">Code valid for <strong>10 minutes</strong>.</p>
    </div>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `EduAttend – Staff Email Verification Code`,
    html: renderEduAttendEmail('Staff Email Verification Code', contentHtml),
    text: `Your EduAttend staff email verification code is: ${otp}\nValid for 10 minutes. Never share this code with anyone.`,
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  if (Array.isArray((info as any).rejected) && (info as any).rejected.length > 0) {
    throw new Error(`Email recipient rejected by mail provider: ${(info as any).rejected.join(', ')}`);
  }
  return { messageId: info.messageId, previewUrl: undefined };
}

// ----------------------------------------------------
// 7. PASSWORD RESET
// ----------------------------------------------------
export async function sendPasswordResetEmail(toEmail: string, resetToken: string, userName: string) {
  const resetUrl = `${config.clientUrl}/reset-password?token=${resetToken}`;
  const transporter = await getTransporter();

  const contentHtml = `
    <h2 style="color: #292126; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Password Reset Request</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
      Hello <strong>${userName}</strong>,<br/>
      We received a request to reset your EduAttend password. Click the button below to set a new password. This link is valid for <strong>30 minutes</strong>.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${resetUrl}" style="background-color: #800021; color: #ffffff; text-decoration: none; padding: 14px 34px; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block;">
        Reset Password
      </a>
    </div>
    <p style="color: #81747A; font-size: 12px; line-height: 1.4; word-break: break-all;">
      Or visit: <a href="${resetUrl}" style="color: #800021;">${resetUrl}</a>
    </p>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: 'EduAttend Password Reset Request',
    html: renderEduAttendEmail('Password Reset', contentHtml),
    text: `Hello ${userName},\n\nPlease use this link to reset your password:\n${resetUrl}\n\nExpires in 30 minutes.`,
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId, previewUrl: undefined };
}

// ----------------------------------------------------
// 8. SECURITY ALERT EMAILS
// ----------------------------------------------------
export async function sendSecurityAlertEmail(
  toEmail: string,
  userName: string,
  alertTitle: string,
  alertMessage: string,
  details?: Record<string, string>
) {
  const transporter = await getTransporter();

  let detailsHtml = '';
  if (details && Object.keys(details).length > 0) {
    detailsHtml = `
      <div style="background-color: #FFF0F3; border-radius: 8px; padding: 14px 18px; margin: 16px 0;">
        ${Object.entries(details)
          .map(([k, v]) => `<p style="margin: 4px 0; font-size: 13px; color: #53434B;"><strong>${k}:</strong> ${v}</p>`)
          .join('')}
      </div>
    `;
  }

  const contentHtml = `
    <h2 style="color: #B91C1C; font-size: 20px; font-weight: 700; margin-top: 0; margin-bottom: 12px;">Security Alert: ${alertTitle}</h2>
    <p style="color: #53434B; font-size: 15px; line-height: 1.6; margin-bottom: 16px;">
      Hello <strong>${userName}</strong>,<br/>
      ${alertMessage}
    </p>
    ${detailsHtml}
    <p style="color: #53434B; font-size: 13px; line-height: 1.5;">
      If you did not perform this activity, your account credentials may be compromised. Please sign in immediately and change your password or contact your campus IT security office.
    </p>
  `;

  const mailOptions = {
    from: getSenderAddress(),
    to: toEmail,
    subject: `Security Alert: ${alertTitle}`,
    html: renderEduAttendEmail('Security Alert', contentHtml),
  };

  const info = await smtpCircuitBreaker.execute(() =>
    retryWithBackoff(() => transporter.sendMail(mailOptions), { maxRetries: 1, baseDelayMs: 250 })
  );
  return { messageId: info.messageId };
}
