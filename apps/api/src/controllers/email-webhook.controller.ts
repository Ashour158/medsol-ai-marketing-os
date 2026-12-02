import {Controller,HttpCode,Param,Post,Req} from '@nestjs/common';
import {EmailDeliveryFeedbackService} from '../connectors/email-delivery-feedback.service.js';

/** E31 inbound provider webhooks. No user session: signature verified, tenant from server route mapping.
 * Needs the raw request body (NestFactory.create(..., {rawBody:true})) and a session-guard exemption for
 * exactly these paths (registration is done by the lead). */
type RawRequest={rawBody?:Buffer;headers:Record<string,unknown>};
export const EMAIL_WEBHOOK_ROUTES=[
 {method:'POST',path:'/webhooks/email/sendgrid/:routeKey'},
 {method:'POST',path:'/webhooks/email/mailgun/:routeKey'},
] as const;
@Controller()
export class EmailWebhookController{
 constructor(private readonly feedback:EmailDeliveryFeedbackService){}
 @Post('webhooks/email/sendgrid/:routeKey') @HttpCode(200)
 sendgrid(@Req() req:RawRequest,@Param('routeKey') routeKey:string){return this.feedback.receive('sendgrid',routeKey,req.rawBody,req.headers)}
 @Post('webhooks/email/mailgun/:routeKey') @HttpCode(200)
 mailgun(@Req() req:RawRequest,@Param('routeKey') routeKey:string){return this.feedback.receive('mailgun',routeKey,req.rawBody,req.headers)}
}
