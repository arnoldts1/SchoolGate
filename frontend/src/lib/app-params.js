const isNode = typeof window === 'undefined';

const getAppParams = () => {
	return {
		appId: import.meta.env.VITE_SUPABASE_URL,
		token: null,
		functionsVersion: null,
		appBaseUrl: import.meta.env.VITE_SUPABASE_URL,
	}
}


export const appParams = {
	...getAppParams()
}
