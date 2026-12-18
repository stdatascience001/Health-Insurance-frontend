
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  createContactInquiry,
  type ContactInquiryPayload,
} from "../../services/contact_services";

interface ContactUsProps {
  embedded?: boolean;
  onExplorePlans?: () => void;
}

export const ContactUs: React.FC<ContactUsProps> = ({
  embedded = false,
  onExplorePlans,
}) => {
  const [formData, setFormData] = useState<ContactInquiryPayload>({
    full_name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const formCardRef = useRef<HTMLDivElement>(null);

  const selectTopicAndScroll = (subject: string) => {
    setFormData((prev) => ({ ...prev, subject }));
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Automatically hide toast notifications after 4.5 seconds
  useEffect(() => {
    if (!successMessage && !errorMessage) return;

    const timer = window.setTimeout(() => {
      setSuccessMessage("");
      setErrorMessage("");
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [successMessage, errorMessage]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");

    try {
      setIsSubmitting(true);

      await createContactInquiry({
        ...formData,
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        subject: formData.subject,
        message: formData.message.trim(),
      });

      setSuccessMessage(
        "Your inquiry has been submitted successfully. Our team will get back to you."
      );

      setFormData({
        full_name: "",
        email: "",
        phone: "",
        subject: "",
        message: "",
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const WrapperTag = embedded ? "section" : "main";

  return (
    <WrapperTag
      id={embedded ? "contact" : undefined}
      className={embedded ? "contact-section-embedded" : "contact-page"}
      aria-label={embedded ? "Contact Us" : undefined}
    >
      {/* Toast Notifications */}
      {(successMessage || errorMessage) && (
        <div
          className={`contact-toast ${successMessage ? "success" : "error"}`}
          role={successMessage ? "status" : "alert"}
          aria-live={successMessage ? "polite" : "assertive"}
        >
          <div className="contact-toast-icon" aria-hidden="true">
            {successMessage ? (
              <svg viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path
                  d="M5 12.5L10 17L19 7"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <span>!</span>
            )}
          </div>

          <div className="contact-toast-content">
            <strong>
              {successMessage
                ? "Message sent successfully!"
                : "Submission failed"}
            </strong>

            <p>{successMessage || errorMessage}</p>
          </div>

          <button
            type="button"
            className="contact-toast-close"
            onClick={() => {
              setSuccessMessage("");
              setErrorMessage("");
            }}
            aria-label="Close notification"
          >
            &times;
          </button>
        </div>
      )}

      {/* HERO SECTION (Standalone mode only) */}
      {!embedded && (
        <section className="contact-hero">
          <div className="contact-hero-content">
            <span className="contact-eyebrow">
              <span className="contact-eyebrow-dot" />
              WE'RE HERE FOR YOU
            </span>

            <h1>
              Let's take care of
              <span> your health, together.</span>
            </h1>

            <p>
              Whether you have questions about our insurance plans,
              need assistance with an application, or require policy
              support, we're always happy to help.
            </p>

            <div className="contact-hero-points">
              <span>✓ Personal assistance</span>
              <span>✓ Clear guidance</span>
              <span>✓ Customer-first support</span>
            </div>
          </div>

          <div className="contact-hero-visual">
            <img
              src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=1000&auto=format&fit=crop&q=85"
              alt="Healthcare professional"
            />

            <div className="contact-image-overlay">
              <div className="contact-overlay-icon">♥</div>
              <div>
                <strong>Your health comes first</strong>
                <span>We're here whenever you need us.</span>
              </div>
            </div>

            <div className="contact-image-decoration" />
          </div>
        </section>
      )}

      {/* SUPPORT CARDS */}
      <section className="contact-support-section">
        <div className="contact-section-heading">
          <span className="contact-section-label">CONTACT US · HOW CAN WE HELP?</span>
          <h2>We're here for every step of your journey.</h2>
          <p>
            Choose a topic below or send us a direct message for personal assistance.
          </p>
        </div>

        <div className="contact-support-grid">
          <button
            type="button"
            className="contact-support-card interactive"
            onClick={() => selectTopicAndScroll("Insurance Plans")}
          >
            <div className="contact-card-icon teal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <h3>Insurance Plans</h3>
            <p>
              Need help understanding coverage, premiums, benefits or
              choosing the right insurance plan?
            </p>
            <span className="contact-card-footer">Plan Assistance <span>→</span></span>
          </button>

          <button
            type="button"
            className="contact-support-card interactive"
            onClick={() => selectTopicAndScroll("Application Support")}
          >
            <div className="contact-card-icon blue">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h8" />
              </svg>
            </div>
            <h3>Applications &amp; Policies</h3>
            <p>
              Get assistance with application status, policy details,
              renewals and account-related questions.
            </p>
            <span className="contact-card-footer">Policy Assistance <span>→</span></span>
          </button>

          <button
            type="button"
            className="contact-support-card interactive"
            onClick={() => selectTopicAndScroll("Claims Support")}
          >
            <div className="contact-card-icon rose">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z" />
              </svg>
            </div>
            <h3>Claims Support</h3>
            <p>
              Have questions about cashless hospitalization,
              reimbursement or the claims process?
            </p>
            <span className="contact-card-footer">Claims Assistance <span>→</span></span>
          </button>
        </div>
      </section>

      {/* CONTACT FORM SECTION */}
      <section className="contact-form-section" id="contact-form">
        <div className="contact-form-info">
          <span className="contact-section-label">GET IN TOUCH</span>
          <h2>Have a question? We'd love to hear from you.</h2>
          <p>
            Fill out the form and tell us how we can assist you.
            Share your query and we'll help you find the right direction.
          </p>

          <div className="contact-info-image">
            <img
              src="https://images.pexels.com/photos/4266943/pexels-photo-4266943.jpeg?auto=compress&dpr=1&h=750&w=1260"
              alt="Doctor consulting a patient using a digital tablet"
            />
            <div className="contact-info-image-caption">
              <strong>Care that goes beyond coverage.</strong>
              <span>Because your well-being matters to us.</span>
            </div>
          </div>

          <div className="contact-trust-note">
            <span>✓</span>
            Your information is handled with care and confidentiality.
          </div>
        </div>

        <div className="contact-form-card" ref={formCardRef}>
          <div className="contact-form-heading">
            <div>
              <h3>Send us a message</h3>
              <p>All fields marked with <span className="required-star">*</span> are required.</p>
            </div>
            <div className="contact-form-icon">✉</div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-name">
                  Full Name <span className="required-star">*</span>
                </label>
                <input
                  id="contact-name"
                  name="full_name"
                  type="text"
                  placeholder="Enter your full name"
                  value={formData.full_name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-email">
                  Email Address <span className="required-star">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  maxLength={254}
                />
              </div>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-phone">Phone Number</label>
              <input
                id="contact-phone"
                name="phone"
                type="tel"
                placeholder="Enter your phone number"
                value={formData.phone}
                onChange={handleChange}
                maxLength={20}
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contact-subject">
                How can we help you? <span className="required-star">*</span>
              </label>
              <select
                id="contact-subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                required
              >
                <option value="" disabled>Select a subject</option>
                <option value="General Inquiry">General Inquiry</option>
                <option value="Insurance Plans">Insurance Plans</option>
                <option value="Application Support">Application Support</option>
                <option value="Policy Related">Policy Related</option>
                <option value="Claims Support">Claims Support</option>
                <option value="Technical Support">Technical Support</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="contact-field">
              <label htmlFor="contact-message">
                Your Message <span className="required-star">*</span>
              </label>
              <textarea
                id="contact-message"
                name="message"
                placeholder="Tell us how we can help you..."
                rows={5}
                value={formData.message}
                onChange={handleChange}
                required
                maxLength={2000}
              />
              <span className="contact-field-hint">
                Please don't include sensitive medical or financial information.
              </span>
            </div>

            <button
              type="submit"
              className="contact-submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Sending..." : "Send Message"}
              <span>→</span>
            </button>

            <p className="contact-form-disclaimer">
              By submitting this form, you agree that we may use your
              information to respond to your inquiry.
            </p>
          </form>

        </div>
      </section>

      {/* BOTTOM CTA */}
      {!embedded && (
        <section className="contact-bottom-cta">
          <div>
            <span>YOUR HEALTH. OUR PRIORITY.</span>
            <h2>We're always happy to help.</h2>
            <p>
              Explore our insurance plans and take the next step
              towards better healthcare protection.
            </p>
          </div>
          {onExplorePlans ? (
            <button
              type="button"
              className="contact-cta-btn"
              onClick={onExplorePlans}
            >
              Explore Insurance Plans <span>→</span>
            </button>
          ) : (
            <Link to="/#plans" className="contact-cta-btn">
              Explore Insurance Plans <span>→</span>
            </Link>
          )}
        </section>
      )}
    </WrapperTag>
  );
};
