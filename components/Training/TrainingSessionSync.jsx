import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import useAuth from '../../hooks/useAuth';
import { backfillTrainingHistoryCache } from '../../helpers/training/trainingHistoryBackfill';
import { flushTrainingOutbox } from '../../helpers/training/trainingSessionStore';

/** Po zalogowaniu i po powrocie sieci ukończona sesja schodzi na serwer sama; cache historii się dociąga. */
export default function TrainingSessionSync() {
	const { auth } = useAuth();
	const userId = auth?.userId;
	const accessToken = auth?.accessToken;

	useEffect(() => {
		if (!accessToken) {
			return undefined;
		}
		const sync = async () => {
			await flushTrainingOutbox(userId, accessToken);
			await backfillTrainingHistoryCache(userId, accessToken);
		};
		sync();
		const unsubscribe = NetInfo.addEventListener((state) => {
			if (state.isConnected) {
				sync();
			}
		});
		return unsubscribe;
	}, [userId, accessToken]);

	return null;
}
