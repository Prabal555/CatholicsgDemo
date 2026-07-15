import { sendEnquiryNotification } from '../../../../utils/submission-email';

export default {
  async afterCreate(event: any) {
    await sendEnquiryNotification(strapi, event.result);
  },
};
