const ContactMessage = require('../Models/ContactMessage');
const NewsletterSubscriber = require('../Models/NewsletterSubscriber');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

exports.listMessages = async (req, res, next) => {
  try {
    const filter = {};
    if (['new', 'read', 'replied', 'archived'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const term = escapeRegex(String(req.query.search).trim());
      filter.$or = ['name', 'email', 'subject', 'message'].map((field) => ({ [field]: { $regex: term, $options: 'i' } }));
    }
    const messages = await ContactMessage.find(filter).sort({ createdAt: -1 }).limit(500);
    res.status(200).json({ status: 'success', results: messages.length, data: { messages } });
  } catch (error) { next(error); }
};

exports.updateMessage = async (req, res, next) => {
  try {
    if (!['new', 'read', 'replied', 'archived'].includes(req.body.status)) {
      return res.status(400).json({ status: 'fail', message: 'Choose a valid message status.' });
    }
    const message = await ContactMessage.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
    if (!message) return res.status(404).json({ status: 'fail', message: 'Message not found.' });
    res.status(200).json({ status: 'success', data: { message } });
  } catch (error) { next(error); }
};

exports.deleteMessage = async (req, res, next) => {
  try {
    const message = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!message) return res.status(404).json({ status: 'fail', message: 'Message not found.' });
    res.status(200).json({ status: 'success', data: { message } });
  } catch (error) { next(error); }
};

exports.listSubscribers = async (req, res, next) => {
  try {
    const filter = {};
    if (['subscribed', 'unsubscribed'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const term = escapeRegex(String(req.query.search).trim());
      filter.email = { $regex: term, $options: 'i' };
    }
    const subscribers = await NewsletterSubscriber.find(filter).sort({ createdAt: -1 }).limit(1000);
    res.status(200).json({ status: 'success', results: subscribers.length, data: { subscribers } });
  } catch (error) { next(error); }
};

exports.updateSubscriber = async (req, res, next) => {
  try {
    if (!['subscribed', 'unsubscribed'].includes(req.body.status)) {
      return res.status(400).json({ status: 'fail', message: 'Choose a valid subscription status.' });
    }
    const isSubscribed = req.body.status === 'subscribed';
    const subscriber = await NewsletterSubscriber.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status, ...(isSubscribed ? { subscribedAt: new Date(), unsubscribedAt: null } : { unsubscribedAt: new Date() }) },
      { new: true, runValidators: true },
    );
    if (!subscriber) return res.status(404).json({ status: 'fail', message: 'Subscriber not found.' });
    res.status(200).json({ status: 'success', data: { subscriber } });
  } catch (error) { next(error); }
};

exports.deleteSubscriber = async (req, res, next) => {
  try {
    const subscriber = await NewsletterSubscriber.findByIdAndDelete(req.params.id);
    if (!subscriber) return res.status(404).json({ status: 'fail', message: 'Subscriber not found.' });
    res.status(200).json({ status: 'success', data: { subscriber } });
  } catch (error) { next(error); }
};
