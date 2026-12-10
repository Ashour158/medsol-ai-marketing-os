import {Y1ContentController} from '../controllers/y1-content.controller.js';
import {CloseoutMediaController} from '../controllers/co-y6-media.controller.js';
import {X3CreativeController} from '../controllers/x3-creative.controller.js';
import {X6IntegrationsController} from '../controllers/x6-integrations.controller.js';
import {Y6RenderController} from '../controllers/y6-render.controller.js';
import {M1MotionController} from '../controllers/m1-motion.controller.js';
import {LiveConnectorsController} from '../controllers/live-connectors.controller.js';
import {EmailWebhookController} from '../controllers/email-webhook.controller.js';
import {Module} from '@nestjs/common';
import {ChannelsHttpController} from '../controllers/channels-http.controller.js';

@Module({controllers:[LiveConnectorsController,ChannelsHttpController,X3CreativeController,X6IntegrationsController,Y1ContentController,CloseoutMediaController,Y6RenderController,M1MotionController,EmailWebhookController]})
export class ChannelsModule {}
