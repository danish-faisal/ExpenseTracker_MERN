import { createContext, useReducer } from "react"
import AppReducer from "./AppReducer";
import axios from 'axios';

// initial State
const initialState = {
    transactions: [],
    error: null,
    loading: true
}

// The API sends either a message or a list of validation messages.
// A network failure has no response at all.
function errorMessage(err) {
    const error = err.response && err.response.data && err.response.data.error;

    if (Array.isArray(error)) {
        return error.join('. ');
    }
    return error || 'Could not reach the server. Please try again.';
}

// Create Context
export const GlobalContext = createContext(initialState);

// Provider Component
export const GlobalProvider = ({ children }) => {
    const [state, dispatch] = useReducer(AppReducer, initialState);

    // Actions
    async function getTransactions() {
        try {
            const res = await axios.get('/api/v1/transactions');

            dispatch({
                type: 'GET_TRANSACTIONS',
                payload: res.data.data
            });
        } catch (err) {
            dispatch({
                type: 'TRANSACTION_ERROR',
                payload: errorMessage(err)
            });
        }
    }

    async function deleteTransaction(id) {
        try {
            await axios.delete(`/api/v1/transactions/${id}`);

            dispatch({
                type: 'DELETE_TRANSACTION',
                payload: id
            });
        } catch (err) {
            dispatch({
                type: 'TRANSACTION_ERROR',
                payload: errorMessage(err)
            });
        }
    }

    async function addTransaction(transaction) {
        const config = {
            headers: {
                'Content-Type': 'application/json'
            }
        }

        try {
            const res = await axios.post('/api/v1/transactions', transaction, config);

            dispatch({
                type: 'ADD_TRANSACTION',
                payload: res.data.data
            });
            return true;
        } catch (err) {
            dispatch({
                type: 'TRANSACTION_ERROR',
                payload: errorMessage(err)
            });
            return false;
        }
    }

    return (
        <GlobalContext.Provider value={{
            transactions: state.transactions,
            addTransaction,
            deleteTransaction,
            getTransactions,
            loading: state.loading,
            error: state.error
        }}>
            {children}
        </GlobalContext.Provider>
    );
} 