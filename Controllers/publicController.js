const NewsletterSubscriber = require('../Models/NewsletterSubscriber');
const ContactMessage = require('../Models/ContactMessage');
const sendEmail = require('../utils/sendEmail');

exports.contact = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ status: 'fail', message: 'Name, email and message are required.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ status: 'fail', message: 'Please provide a valid email address.' });
    }
    const contactMessage = await ContactMessage.create({
      name: String(name).trim().slice(0, 100),
      email: normalizedEmail,
      subject: String(subject || 'General inquiry').trim().slice(0, 120),
      message: String(message).trim().slice(0, 5000),
    });
    let notificationSent = false;
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      try {
        await sendEmail({
          email: process.env.EMAIL_USER,
          replyTo: normalizedEmail,
          subject: `[PAPAYA Contact] ${contactMessage.subject}`,
          message: `From: ${contactMessage.name} <${normalizedEmail}>\n\n${contactMessage.message}`,
        });
        notificationSent = true;
      } catch (mailError) {
        console.error('Contact notification email failed:', mailError.message);
      }
    }
    res.status(201).json({ status: 'success', message: 'Your message has been sent.', notificationSent });
  } catch (err) { next(err); }
};

exports.subscribe = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ status: 'fail', message: 'Please provide a valid email address.' });
    }
    await NewsletterSubscriber.findOneAndUpdate(
      { email },
      { $set: { status: 'subscribed', subscribedAt: new Date(), unsubscribedAt: null }, $setOnInsert: { email } },
      { upsert: true, new: true, runValidators: true },
    );
    res.status(200).json({ status: 'success', message: 'You are subscribed to the newsletter.' });
  } catch (err) { next(err); }
};

exports.unsubscribe = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ status: 'fail', message: 'Please provide a valid email address.' });
    }
    const subscriber = await NewsletterSubscriber.findOneAndUpdate(
      { email }, { $set: { status: 'unsubscribed', unsubscribedAt: new Date() } }, { new: true },
    );
    res.status(200).json({ status: 'success', message: subscriber ? 'You have been unsubscribed.' : 'No subscription was found for this email.' });
  } catch (err) { next(err); }
};
