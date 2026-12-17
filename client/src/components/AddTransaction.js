import React, { useContext, useState } from 'react';
import { GlobalContext } from '../context/GlobalState';

export const AddTransaction = () => {
    const { addTransaction, error } = useContext(GlobalContext);

    const [text, setText] = useState("");
    const [amount, setAmount] = useState(0);

    const onSubmit = async (e) => {
        e.preventDefault();

        const newTransaction = {
            text,
            amount: +amount
        };

        // Keep what the user typed if the server rejects it, so they can correct it.
        if (await addTransaction(newTransaction)) {
            setText("");
            setAmount(0);
        }
    }

    return (
        <>
            <h3>Add new transaction</h3>
            <form onSubmit={onSubmit}>
                <div className="form-control">
                    <label htmlFor="text">Text</label>
                    <input id="text" type="text" maxLength={100} placeholder="Enter text..." value={text} onChange={(e) => setText(e.target.value)} />
                </div>
                <div className="form-control">
                    <label htmlFor="amount"
                    >Amount <br />
                        (negative - expense, positive - income)</label
                    >
                    <input id="amount" type="number" step="0.01" placeholder="Enter amount..." value={amount} onChange={(e) => setAmount(e.target.value)} />
                </div>
                {error && <p className="error" role="alert">{error}</p>}
                <button className="btn">Add transaction</button>
            </form>
        </>
    );
};
