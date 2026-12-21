import transporter from "../config/mail.js";

const sendOTP = async (email, otp) => {

    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Your OTP Verification Code',
        html: `
            <div style="margin: 0; padding: 40px 16px; background-color: #f4f5f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827;">
                <div style="max-width: 460px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 36px 32px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);">
                    <p style="margin: 0 0 8px 0; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #6b7280;">
                        Verification Code
                    </p>
                    <h2 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; color: #111827;">
                        Verify your email address
                    </h2>
                    <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #4b5563;">
                        Enter the code below to complete your verification. This code will expire in <strong style="color: #111827;">5 minutes</strong>.
                    </p>
                    <div style="margin: 0 0 24px 0; padding: 18px 20px; background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; text-align: center;">
                        <code id="otp-code" style="display: inline-block; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; padding-left: 8px; color: #111827; user-select: all; -webkit-user-select: all; cursor: text;">${otp}</code>
                        <div style="margin-top: 14px;">
                            <button
                                type="button"
                                onclick="var t=document.getElementById('otp-code').textContent,b=this,fb=function(){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');document.body.removeChild(a);};if(window.isSecureContext&&navigator.clipboard){navigator.clipboard.writeText(t).catch(fb);}else{fb();}b.textContent='Copied!';setTimeout(function(){b.textContent='Copy Code';},2000);"
                                style="display: inline-block; padding: 8px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 500; color: #ffffff; background-color: #111827; border: none; border-radius: 6px; cursor: pointer;"
                            >Copy Code</button>
                        </div>
                    </div>
                    <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 0 0 16px 0;" />
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #9ca3af;">
                        If you didn’t request this code, you can safely ignore this email.
                    </p>
                </div>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);
};

export default sendOTP;