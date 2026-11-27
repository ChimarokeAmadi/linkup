import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    // The chat room the message was sent in (the Room model is added in phase 3).
    room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      maxlength: [2000, 'Message is too long (2000 characters max)'],
    },
  },
  { timestamps: true }, // createdAt = when the message was sent
);

// Loading a room's history means "newest messages in this room": this index serves that query.
messageSchema.index({ room: 1, createdAt: -1 });

messageSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);
