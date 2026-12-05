import { Router } from 'express';
import { tournamentController } from '../controllers/tournamentController.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { ROLES } from '../config/constants.js';

const router = Router();

router.get('/', tournamentController.getTournaments);
router.get('/:id', optionalAuthenticate, tournamentController.getTournamentById);
router.get('/:id/slots', optionalAuthenticate, tournamentController.getSlots);
router.get('/:id/room-credentials', authenticate, tournamentController.getRoomCredentials);

// Super Admin creates tournaments; Super Admin or assigned Match Master updates room credentials
router.post('/', authenticate, requireRole([ROLES.SUPER_ADMIN]), tournamentController.createTournament);
router.put('/:id', authenticate, requireRole([ROLES.SUPER_ADMIN, ROLES.MATCH_MASTER]), tournamentController.updateTournament);

export default router;
