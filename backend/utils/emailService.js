class EmailService {
  constructor(ses, source, configurationSetName) {
    this.SES = ses;
    this.source = source;
    this.configurationSetName = configurationSetName;
  }

  setTemplateName(templateName) {
    this.templateName = templateName;
  }

  async sendEmail(destinationList, templateData) {
    var params = {};
    var desination = {
      BccAddresses: destinationList,
    };

    params.Source = this.source;
    params.Destination = desination;
    params.Template = this.templateName;
    params.TemplateData = JSON.stringify(templateData);
    params.ConfigurationSetName = this.configurationSetName;

    try {
      await this.SES.sendTemplatedEmail(params);
    } catch (e) {
      console.log(e);
      throw new Error("Something went wrong sending the email template.");
    }
  }

  // An email written in code rather than an SES template.
  async sendMessage(address, { subject, text, html }) {
    const part = (Data) => ({ Data, Charset: "UTF-8" });
    try {
      await this.SES.sendEmail({
        Source: `Oasis <${this.source}>`,
        Destination: { ToAddresses: [address] },
        Message: {
          Subject: part(subject),
          Body: { Text: part(text), Html: part(html) },
        },
        ConfigurationSetName: this.configurationSetName,
      });
    } catch (e) {
      console.log(e);
      throw new Error("Something went wrong sending the email.");
    }
  }
}
module.exports = EmailService;
